const { v4: uuidv4 } = require("uuid");
const { getContext } = require("../context/contextManager");
const { buildSystemPrompt } = require("../prompt/promptEngine");
const { assertSafe } = require("../prompt/injectionFilter");
const { withFallback } = require("./fallback");
const providerLayer = require("../provider/providerLayer");
const memoryEngine = require("../memory/memoryEngine");
const { summarizeIfNeeded } = require("../memory/summarizer");
const { calculateCost } = require("../token/costTracker");
const { publishUsageUpdated } = require("../../events/redisPublisher");
const config = require("../../config/config");
const logger = require("../../utils/logger");
const { ValidationError } = require("../../utils/errors");

/**
 * Strip HTML tags and sanitize input text.
 * @param {string} text
 * @returns {string}
 */
function sanitizeText(text) {
  return text
    .replace(/<[^>]*>/g, "") // strip HTML tags
    .replace(/\x00/g, "") // remove null bytes
    .trim();
}

/**
 * Core AI pipeline: context → prompt → provider → return reply.
 *
 * @param {{
 *   user_id: string,
 *   source: string,
 *   message: string,
 *   model?: string,
 *   personality?: string,
 *   language?: string,
 *   options?: object,
 *   prisma: object,
 *   redis: object
 * }} params
 * @returns {Promise<{ reply: string, model_used: string, tokens: object, session_id: string }>}
 */
async function processChat({
  user_id,
  source,
  message,
  model,
  personality,
  language,
  options = {},
  prisma,
  redis,
}) {
  const sessionId = uuidv4();

  // 1. Injection check
  assertSafe(message);

  // 2. Sanitize
  const cleanMessage = sanitizeText(message);
  if (!cleanMessage) {
    throw new ValidationError("Message cannot be empty after sanitization");
  }

  // 3. Load user config from DB for defaults
  let userConfig = null;
  try {
    userConfig = await prisma.userConfig.findUnique({
      where: { user_id_source: { user_id, source } },
    });
  } catch {
    // Non-fatal — use defaults
  }

  const resolvedModel = model || userConfig?.model || config.DEFAULT_MODEL;
  const resolvedPersonality =
    personality || userConfig?.personality || "friendly";
  const resolvedLanguage = language || userConfig?.language || "id";
  const maxContext = options.max_context || userConfig?.max_context || 10;

  // 4. Get conversation context
  const { messages: history, summary } = await getContext({
    user_id,
    source,
    max_context: maxContext,
    prisma,
    redis,
  });

  // 5. Build system prompt
  const systemPrompt = buildSystemPrompt({
    personality: resolvedPersonality,
    language: resolvedLanguage,
  });

  // 6. Assemble messages array
  const messages = [{ role: "system", content: systemPrompt }];

  // Inject summary as context if available
  if (summary) {
    messages.push({
      role: "system",
      content: `Previous conversation summary: ${summary}`,
    });
  }

  messages.push(...history);
  messages.push({ role: "user", content: cleanMessage });

  // 7. Call LLM via fallback chain
  let result;
  let modelUsed = resolvedModel;

  result = await withFallback(async (m) => {
    modelUsed = m;
    return providerLayer.complete({ model: m, messages, options });
  }, resolvedModel);

  logger.info("Chat processed", {
    user_id,
    source,
    model_used: modelUsed,
    tokens: result.tokens,
    session_id: sessionId,
  });

  // 8. Persist messages, usage, and publish event (non-blocking)
  setImmediate(async () => {
    try {
      await memoryEngine.saveMessage({
        user_id,
        source,
        role: "user",
        content: cleanMessage,
        tokens: result.tokens.input,
        prisma,
        redis,
      });
      await memoryEngine.saveMessage({
        user_id,
        source,
        role: "assistant",
        content: result.content,
        tokens: result.tokens.output,
        prisma,
        redis,
      });
      await summarizeIfNeeded({ user_id, source, prisma });

      const cost = calculateCost({
        model: modelUsed,
        tokens_input: result.tokens.input,
        tokens_output: result.tokens.output,
      });

      await prisma.usage.create({
        data: {
          user_id,
          source,
          model: modelUsed,
          tokens_input: result.tokens.input,
          tokens_output: result.tokens.output,
          cost_usd: cost,
        },
      });

      await publishUsageUpdated({ user_id, tokens: result.tokens, cost });
    } catch (err) {
      logger.error("Failed to persist usage/memory", {
        user_id,
        source,
        error: err.message,
      });
    }
  });

  return {
    reply: result.content,
    model_used: modelUsed,
    tokens: result.tokens,
    session_id: sessionId,
  };
}

module.exports = { processChat };

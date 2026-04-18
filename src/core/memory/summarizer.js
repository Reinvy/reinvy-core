const providerLayer = require("../provider/providerLayer");
const config = require("../../config/config");
const logger = require("../../utils/logger");

const SUMMARIZE_THRESHOLD = 30; // summarize when history exceeds this
const SUMMARIZE_BATCH = 20; // how many old messages to summarize

/**
 * Summarize oldest messages if conversation history is too long.
 * @param {{ user_id: string, source: string, prisma: object }} params
 */
async function summarizeIfNeeded({ user_id, source, prisma }) {
  const count = await prisma.conversation.count({ where: { user_id, source } });

  if (count <= SUMMARIZE_THRESHOLD) return;

  // Get the oldest SUMMARIZE_BATCH messages
  const oldMessages = await prisma.conversation.findMany({
    where: { user_id, source },
    orderBy: { created_at: "asc" },
    take: SUMMARIZE_BATCH,
  });

  if (oldMessages.length === 0) return;

  // Format them for summarization
  const conversationText = oldMessages
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  try {
    const summaryResult = await providerLayer.complete({
      model: config.DEFAULT_MODEL,
      messages: [
        {
          role: "system",
          content:
            "You are a conversation summarizer. Create a concise summary of the following conversation that preserves key context, decisions, and important information. Be brief.",
        },
        {
          role: "user",
          content: `Summarize this conversation:\n\n${conversationText}`,
        },
      ],
      options: { max_tokens: 500 },
    });

    // Upsert summary
    await prisma.summary.upsert({
      where: { user_id_source: { user_id, source } },
      update: { summary: summaryResult.content },
      create: { user_id, source, summary: summaryResult.content },
    });

    // Delete the summarized messages
    const ids = oldMessages.map((m) => m.id);
    await prisma.conversation.deleteMany({ where: { id: { in: ids } } });

    logger.info("Conversation summarized", {
      user_id,
      source,
      messages_summarized: ids.length,
    });
  } catch (err) {
    // Non-fatal — summarization failure should not block chat
    logger.warn("Summarization failed", {
      user_id,
      source,
      error: err.message,
    });
  }
}

module.exports = { summarizeIfNeeded };

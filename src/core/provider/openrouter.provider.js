const OpenAI = require("openai");
const config = require("../../config/config");
const { ProviderError } = require("../../utils/errors");
const logger = require("../../utils/logger");

let client;

function getClient() {
  if (!client) {
    client = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: config.OPENROUTER_API_KEY,
      defaultHeaders: {
        "HTTP-Referer": "https://reinvy.ai",
        "X-Title": "Reinvy AI",
      },
    });
  }
  return client;
}

/**
 * @param {{ model: string, messages: Array<{role: string, content: string}>, options?: object }} params
 * @returns {Promise<{ content: string, tokens: { input: number, output: number, total: number } }>}
 */
async function complete({ model, messages, options = {} }) {
  try {
    const response = await getClient().chat.completions.create({
      model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.max_tokens ?? 2048,
    });

    const choice = response.choices[0];
    if (!choice || !choice.message) {
      throw new ProviderError("No response from OpenRouter");
    }

    const usage = response.usage || {};
    return {
      content: choice.message.content,
      tokens: {
        input: usage.prompt_tokens || 0,
        output: usage.completion_tokens || 0,
        total: usage.total_tokens || 0,
      },
    };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    logger.error("OpenRouter provider error", { error: err.message, model });
    throw new ProviderError(`OpenRouter error: ${err.message}`);
  }
}

module.exports = { complete };

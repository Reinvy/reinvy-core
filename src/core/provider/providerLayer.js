const OpenAI = require("openai");
const config = require("../../config/config");
const { ProviderError } = require("../../utils/errors");
const providers = {
  openai: () => ({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: "https://api.openai.com/v1",
  }),
  openrouter: () => ({
    apiKey: config.OPENROUTER_API_KEY,
    baseURL: "https://openrouter.ai/api/v1",
  }),
  ollama: () => ({
    apiKey: "ollama",
    baseURL: process.env.OLLAMA_URL || "http://localhost:11434/v1",
  }),
};
let client;
function getClient() {
  const settings = providers[config.PROVIDER]?.();
  if (!settings?.apiKey) throw new ProviderError("Provider is not configured");
  return (client ??= new OpenAI({
    ...settings,
    maxRetries: 0,
    timeout: 45000,
  }));
}
async function complete({ model, messages, options = {}, onDelta, signal }) {
  if (config.PROVIDER === "mock") {
    const content = messages
      .filter((m) => m.role === "user")
      .map((m) => (typeof m.content === "string" ? m.content : "[image]"))
      .join(" | ");
    for (const part of content.match(/.{1,20}/gs) || []) await onDelta?.(part);
    return {
      content,
      tokens: { input: messages.length, output: 1, total: messages.length + 1 },
    };
  }
  let content = "",
    usage;
  const body = {
    model,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.max_tokens ?? 2048,
  };
  try {
    if (onDelta) {
      const stream = await getClient().chat.completions.create(
        { ...body, stream: true, stream_options: { include_usage: true } },
        { signal },
      );
      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content;
        if (token) {
          content += token;
          await onDelta(token);
        }
        if (chunk.usage) usage = chunk.usage;
      }
    } else {
      const response = await getClient().chat.completions.create(body, {
        signal,
      });
      content = response.choices[0]?.message.content;
      usage = response.usage;
    }
    if (!content) throw new ProviderError();
    return {
      content,
      tokens: {
        input: usage?.prompt_tokens ?? 0,
        output: usage?.completion_tokens ?? 0,
        total: usage?.total_tokens ?? 0,
      },
    };
  } catch (e) {
    const err = new ProviderError("Unable to complete request");
    err.retryable = !content && [429, 503].includes(e.status);
    throw err;
  }
}
module.exports = { complete, getClient };

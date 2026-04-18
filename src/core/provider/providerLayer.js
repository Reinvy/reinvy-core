const config = require("../../config/config");
const { ProviderError } = require("../../utils/errors");

const providers = {
  openrouter: require("./openrouter.provider"),
  openai: require("./openai.provider"),
};

/**
 * Abstraction layer — interface projects never know which provider is used.
 * @param {{ model: string, messages: Array<{role: string, content: string}>, options?: object }} params
 * @returns {Promise<{ content: string, tokens: { input: number, output: number, total: number } }>}
 */
async function complete({ model, messages, options = {} }) {
  const providerName = config.PROVIDER;
  const provider = providers[providerName];

  if (!provider) {
    throw new ProviderError(`Unknown provider: ${providerName}`);
  }

  return provider.complete({ model, messages, options });
}

module.exports = { complete };

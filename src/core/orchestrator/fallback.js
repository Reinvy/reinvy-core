const { ProviderError } = require("../../utils/errors");
const logger = require("../../utils/logger");

const MODEL_CHAIN = [
  "mistralai/mistral-7b-instruct",
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
];

const MAX_RETRIES_PER_MODEL = 3;
const RETRY_DELAY_MS = 1000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute fn with retry + model fallback.
 * @param {(model: string) => Promise<any>} fn - function that takes a model name
 * @param {string} preferredModel - model to try first (if not in chain, chain is used as-is)
 * @returns {Promise<any>}
 */
async function withFallback(fn, preferredModel) {
  // Build chain: preferred model first (if not already in chain), then remaining
  const chain =
    preferredModel && !MODEL_CHAIN.includes(preferredModel)
      ? [preferredModel, ...MODEL_CHAIN]
      : preferredModel
        ? [preferredModel, ...MODEL_CHAIN.filter((m) => m !== preferredModel)]
        : MODEL_CHAIN;

  let lastError;

  for (const model of chain) {
    for (let attempt = 1; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        return await fn(model);
      } catch (err) {
        lastError = err;
        const isRetryable =
          err instanceof ProviderError || err.code === "ETIMEDOUT";
        if (!isRetryable) throw err; // Don't retry client errors

        logger.warn("Provider attempt failed, retrying", {
          model,
          attempt,
          error: err.message,
        });

        if (attempt < MAX_RETRIES_PER_MODEL) {
          await sleep(RETRY_DELAY_MS * attempt);
        }
      }
    }
    logger.warn("All retries exhausted for model, trying fallback", { model });
  }

  throw lastError || new ProviderError("All models in fallback chain failed");
}

module.exports = { withFallback, MODEL_CHAIN };

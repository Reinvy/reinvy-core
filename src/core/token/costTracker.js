// Approximate pricing per 1M tokens (input/output) in USD — as of early 2026
// Source: OpenRouter pricing page
const MODEL_PRICING = {
  "mistralai/mistral-7b-instruct": { input: 0.07, output: 0.07 },
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "openai/gpt-4o": { input: 5.0, output: 15.0 },
  "anthropic/claude-3-haiku": { input: 0.25, output: 1.25 },
  "anthropic/claude-3-opus": { input: 15.0, output: 75.0 },
  "google/gemini-pro": { input: 0.5, output: 1.5 },
};

const DEFAULT_PRICING = { input: 1.0, output: 3.0 }; // fallback

/**
 * Calculate estimated cost in USD for a request.
 * @param {{ model: string, tokens_input: number, tokens_output: number }} params
 * @returns {number} cost in USD
 */
function calculateCost({ model, tokens_input, tokens_output }) {
  const pricing = MODEL_PRICING[model] || DEFAULT_PRICING;
  const inputCost = (tokens_input / 1_000_000) * pricing.input;
  const outputCost = (tokens_output / 1_000_000) * pricing.output;
  return parseFloat((inputCost + outputCost).toFixed(8));
}

module.exports = { calculateCost };

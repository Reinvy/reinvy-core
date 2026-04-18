/**
 * Rough token estimator (pre-request, before actual LLM call).
 * Uses ~1.33 tokens per word as approximation.
 * @param {string} text
 * @returns {number}
 */
function estimateTokens(text) {
  if (!text) return 0;
  const words = text.trim().split(/\s+/).length;
  return Math.ceil(words * 1.33);
}

/**
 * Extract token counts from LLM response usage object.
 * @param {{ prompt_tokens?: number, completion_tokens?: number, total_tokens?: number }} usage
 * @returns {{ input: number, output: number, total: number }}
 */
function extractTokens(usage = {}) {
  return {
    input: usage.prompt_tokens || 0,
    output: usage.completion_tokens || 0,
    total: usage.total_tokens || 0,
  };
}

module.exports = { estimateTokens, extractTokens };

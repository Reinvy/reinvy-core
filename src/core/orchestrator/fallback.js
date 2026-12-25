const config = require("../../config/config");
async function withFallback(fn, model) {
  try {
    return await fn(model);
  } catch (err) {
    const fallback = process.env.FALLBACK_MODEL;
    if (
      !err.retryable ||
      !fallback ||
      fallback === model ||
      !config.MODELS.has(fallback)
    )
      throw err;
    return fn(fallback);
  }
}
module.exports = { withFallback };

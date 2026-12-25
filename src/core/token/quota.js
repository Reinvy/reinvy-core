const { RateLimitError } = require("../../utils/errors");
const config = require("../../config/config");
async function checkBudget(db, { owner, source }) {
  if (!config.MONTHLY_TOKEN_LIMIT) return;
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const { _sum } = await db.usage.aggregate({
    where: { user_id: owner, source, created_at: { gte: start } },
    _sum: { tokens_input: true, tokens_output: true },
  });
  const used = (_sum.tokens_input || 0) + (_sum.tokens_output || 0);
  if (used >= config.MONTHLY_TOKEN_LIMIT)
    throw new RateLimitError("Monthly token allowance reached");
}
module.exports = { checkBudget };

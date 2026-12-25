const { estimateTokens } = require("../token/tokenManager");
// Keep a continuous suffix of the most recent turns within the history allowance.
function limitMessages(messages, maxContext, budget = 6000) {
  const selected = [];
  for (const message of messages.slice(-maxContext).reverse()) {
    const cost =
      4 +
      Math.max(
        estimateTokens(message.content),
        Math.ceil(message.content.length / 3),
      );
    if (cost > budget) break;
    selected.unshift(message);
    budget -= cost;
  }
  return selected;
}
module.exports = { limitMessages };

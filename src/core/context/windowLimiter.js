/**
 * Trim messages array to maxContext from the end (keep most recent).
 * @param {Array<{role: string, content: string}>} messages
 * @param {number} maxContext
 * @returns {Array<{role: string, content: string}>}
 */
function limitMessages(messages, maxContext) {
  if (!Array.isArray(messages) || messages.length <= maxContext) {
    return messages;
  }
  return messages.slice(messages.length - maxContext);
}

module.exports = { limitMessages };

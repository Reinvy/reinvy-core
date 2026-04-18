const { ValidationError } = require("../../utils/errors");

// Patterns that indicate prompt injection attempts
const INJECTION_PATTERNS = [
  /ignore\s+(previous|all|prior)\s+instructions?/i,
  /you\s+are\s+now\s+(a|an)\s+/i,
  /disregard\s+(all|your|previous|prior)/i,
  /pretend\s+you\s+are/i,
  /forget\s+(your|all|previous)\s+instructions?/i,
  /act\s+as\s+(if\s+you\s+are|a|an)\s+/i,
  /jailbreak/i,
  /do\s+anything\s+now/i,
  /dan\s+mode/i,
  /override\s+(your\s+)?(system\s+)?prompt/i,
  /system\s+prompt\s*:/i,
  /\[INST\]/i,
  /<\|im_start\|>/i,
];

/**
 * Check if text contains prompt injection patterns.
 * @param {string} text
 * @returns {{ safe: boolean, reason: string|null }}
 */
function checkInjection(text) {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        safe: false,
        reason: `Potential prompt injection detected: ${pattern.source}`,
      };
    }
  }
  return { safe: true, reason: null };
}

/**
 * Throws ValidationError if injection is detected.
 * @param {string} text
 */
function assertSafe(text) {
  const result = checkInjection(text);
  if (!result.safe) {
    throw new ValidationError("Message contains disallowed content");
  }
}

module.exports = { checkInjection, assertSafe };

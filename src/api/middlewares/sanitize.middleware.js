const { ValidationError } = require("../../utils/errors");

const MAX_MESSAGE_LENGTH = 2000;

/**
 * Sanitize req.body.message: strip HTML, remove null bytes, limit length.
 */
function sanitizeMiddleware(req, res, next) {
  if (!req.body || req.body.message === undefined) {
    return next();
  }

  let msg = String(req.body.message);

  // Remove null bytes
  msg = msg.replace(/\x00/g, "");

  // Strip HTML tags
  msg = msg.replace(/<[^>]*>/g, "");

  // Trim
  msg = msg.trim();

  if (msg.length > MAX_MESSAGE_LENGTH) {
    return next(
      new ValidationError(
        `Message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters`,
      ),
    );
  }

  req.body.message = msg;
  next();
}

module.exports = sanitizeMiddleware;

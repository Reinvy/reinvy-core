const { AuthError } = require("../../utils/errors");
const config = require("../../config/config");

/**
 * Validate X-Service-Key header against the configured SERVICE_KEYS list.
 */
function authMiddleware(req, res, next) {
  const serviceKey = req.headers["x-service-key"];

  if (!serviceKey) {
    return next(new AuthError("Missing X-Service-Key header"));
  }

  if (!config.SERVICE_KEYS.includes(serviceKey)) {
    return next(new AuthError("Invalid service key"));
  }

  req.serviceKey = serviceKey;
  next();
}

module.exports = authMiddleware;

const rateLimit = require("express-rate-limit");
const { RateLimitError } = require("../../utils/errors");

const rateLimitHandler = (req, res) => {
  res.status(429).json({
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests, please slow down",
    },
  });
};

// 10 requests per minute per user_id (extracted from body)
const userRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => `user:${req.body?.user_id || req.ip}`,
  handler: rateLimitHandler,
  standardHeaders: true,
  legacyHeaders: false,
});

// 500 requests per minute per service key
const serviceRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 500,
  keyGenerator: (req) => `service:${req.headers["x-service-key"] || req.ip}`,
  handler: rateLimitHandler,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { userRateLimit, serviceRateLimit };

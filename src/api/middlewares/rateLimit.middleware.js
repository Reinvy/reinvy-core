const { RateLimitError, AppError } = require("../../utils/errors");

// Fixed UTC-minute windows shared by all Core processes. TTL is set atomically.
const increment = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], 120) end
return count
`;
function limit(max, key) {
  return async (req, res, next) => {
    const window = Math.floor(Date.now() / 60000);
    try {
      const count = await req.app.locals.redis.eval(
        increment,
        1,
        "reinvy:limit:" + window + ":" + key(req.scope),
      );
      if (count > max) {
        res.set(
          "Retry-After",
          String(
            Math.max(1, Math.ceil(((window + 1) * 60000 - Date.now()) / 1000)),
          ),
        );
        return next(new RateLimitError());
      }
      next();
    } catch {
      next(
        new AppError(
          "Rate limiter unavailable",
          503,
          "TEMPORARILY_UNAVAILABLE",
        ),
      );
    }
  };
}
module.exports = {
  userRateLimit: limit(10, (s) => "user:" + s.source + ":" + s.owner),
  serviceRateLimit: limit(500, (s) => "service:" + s.source),
};

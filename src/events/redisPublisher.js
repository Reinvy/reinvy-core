const { getRedis } = require("../core/memory/sessionStore");
const logger = require("../utils/logger");

function publish(channel, payload) {
  const redis = getRedis();
  if (!redis) return Promise.resolve();
  return redis.publish(channel, JSON.stringify(payload)).catch((err) => {
    logger.warn("Redis publish failed", { channel, error: err.message });
  });
}

function publishUsageUpdated({ user_id, tokens, cost }) {
  return publish("reinvy:usage:updated", {
    user_id,
    tokens,
    cost,
    timestamp: new Date().toISOString(),
  });
}

function publishMemoryCleared({ user_id, source }) {
  return publish("reinvy:memory:cleared", {
    user_id,
    source,
    timestamp: new Date().toISOString(),
  });
}

function publishSessionExpired({ user_id, session_id }) {
  return publish("reinvy:session:expired", {
    user_id,
    session_id,
    timestamp: new Date().toISOString(),
  });
}

function publishCriticalError({ code, message }) {
  return publish("reinvy:error:critical", {
    code,
    message,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  publishUsageUpdated,
  publishMemoryCleared,
  publishSessionExpired,
  publishCriticalError,
};

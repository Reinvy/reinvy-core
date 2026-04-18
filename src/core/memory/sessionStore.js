const SESSION_TTL = 86400; // 24 hours

let redisInstance = null;

function setRedis(client) {
  redisInstance = client;
}

function getRedis() {
  return redisInstance;
}

async function getSession(key) {
  const redis = getRedis();
  if (!redis) return null;
  const data = await redis.get(key);
  return data ? JSON.parse(data) : null;
}

async function setSession(key, data, ttl = SESSION_TTL) {
  const redis = getRedis();
  if (!redis) return;
  await redis.setex(key, ttl, JSON.stringify(data));
}

async function deleteSession(key) {
  const redis = getRedis();
  if (!redis) return;
  await redis.del(key);
}

module.exports = { setRedis, getRedis, getSession, setSession, deleteSession };

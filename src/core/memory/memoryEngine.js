const { setSession, deleteSession } = require("./sessionStore");
const logger = require("../../utils/logger");

const CACHE_TTL = 86400; // 24 hours

function cacheKey(user_id, source) {
  return `ctx:${user_id}:${source}`;
}

/**
 * Save a single message to the conversation history.
 * Also invalidates the Redis context cache.
 */
async function saveMessage({
  user_id,
  source,
  role,
  content,
  tokens,
  prisma,
  redis,
}) {
  await prisma.conversation.create({
    data: { user_id, source, role, content, tokens: tokens || null },
  });

  // Invalidate cache so next context load is fresh
  try {
    const key = cacheKey(user_id, source);
    await deleteSession(key);
  } catch {
    // Non-fatal
  }
}

/**
 * Get conversation history — cache-first.
 */
async function getHistory({ user_id, source, limit = 20, prisma, redis }) {
  const key = cacheKey(user_id, source);

  // Try Redis cache
  try {
    const cached = await redis.get(key);
    if (cached) {
      const messages = JSON.parse(cached);
      return messages.slice(-limit);
    }
  } catch {
    // Cache miss
  }

  // Load from DB
  const records = await prisma.conversation.findMany({
    where: { user_id, source },
    orderBy: { created_at: "asc" },
    take: limit,
    select: { role: true, content: true, created_at: true },
  });

  // Cache result
  try {
    await redis.setex(key, CACHE_TTL, JSON.stringify(records));
  } catch {
    // Non-fatal
  }

  return records;
}

/**
 * Clear all conversation history and summary for a user.
 */
async function clearHistory({ user_id, source, prisma, redis }) {
  await prisma.conversation.deleteMany({ where: { user_id, source } });
  await prisma.summary.deleteMany({ where: { user_id, source } });

  // Invalidate cache
  try {
    await deleteSession(cacheKey(user_id, source));
  } catch {
    // Non-fatal
  }

  logger.info("Memory cleared", { user_id, source });
}

module.exports = { saveMessage, getHistory, clearHistory };

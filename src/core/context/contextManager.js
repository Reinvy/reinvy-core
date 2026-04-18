const { limitMessages } = require("./windowLimiter");

/**
 * Build context for an AI request from conversation history + optional summary.
 * Uses Redis cache-first, falls back to DB.
 *
 * @param {{ user_id: string, source: string, max_context?: number, prisma: object, redis: object }} params
 * @returns {Promise<{ messages: Array<{role: string, content: string}>, summary: string|null }>}
 */
async function getContext({
  user_id,
  source,
  max_context = 10,
  prisma,
  redis,
}) {
  const cacheKey = `ctx:${user_id}:${source}`;

  // Try Redis cache first
  let cachedHistory = null;
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      cachedHistory = JSON.parse(cached);
    }
  } catch {
    // Cache miss or error — fall through to DB
  }

  // Get summary from DB
  let summary = null;
  try {
    const summaryRecord = await prisma.summary.findUnique({
      where: { user_id_source: { user_id, source } },
    });
    if (summaryRecord) {
      summary = summaryRecord.summary;
    }
  } catch {
    // Non-fatal — continue without summary
  }

  let rawMessages = cachedHistory;

  if (!rawMessages) {
    // Load from DB
    const records = await prisma.conversation.findMany({
      where: { user_id, source },
      orderBy: { created_at: "asc" },
      take: max_context * 2, // fetch extra, limit after
      select: { role: true, content: true },
    });
    rawMessages = records;
  }

  const trimmed = limitMessages(rawMessages, max_context);

  return { messages: trimmed, summary };
}

module.exports = { getContext };

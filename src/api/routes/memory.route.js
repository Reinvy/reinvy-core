const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const { getHistory, clearHistory } = require("../../core/memory/memoryEngine");
const { publishMemoryCleared } = require("../../events/redisPublisher");

// GET /api/v1/memory/:user_id
router.get("/:user_id", authMiddleware, async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const limit = parseInt(req.query.limit) || 20;
    const source = req.query.source;
    const { prisma, redis } = req.app.locals;

    const messages = await getHistory({
      user_id,
      source: source || "%",
      limit,
      prisma,
      redis,
    });

    // Get summary
    let summary = null;
    try {
      if (source) {
        const summaryRecord = await prisma.summary.findUnique({
          where: { user_id_source: { user_id, source } },
        });
        summary = summaryRecord?.summary || null;
      }
    } catch {
      /* non-fatal */
    }

    const totalCount = await prisma.conversation.count({
      where: { user_id, ...(source ? { source } : {}) },
    });

    res.json({
      success: true,
      data: { user_id, messages, summary, total_messages: totalCount },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/memory/:user_id
router.delete("/:user_id", authMiddleware, async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const source = req.query.source || "all";
    const { prisma, redis } = req.app.locals;

    if (source === "all") {
      // Clear all sources for this user
      await prisma.conversation.deleteMany({ where: { user_id } });
      await prisma.summary.deleteMany({ where: { user_id } });
    } else {
      await clearHistory({ user_id, source, prisma, redis });
    }

    // Publish event
    try {
      await publishMemoryCleared({ user_id, source });
    } catch {
      /* non-fatal */
    }

    res.json({ success: true, message: `Memory cleared for ${user_id}` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

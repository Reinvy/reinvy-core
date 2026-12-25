const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");

// GET /api/v1/usage/:user_id
router.get("/:user_id", authMiddleware, async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const { prisma } = req.app.locals;

    // Current month range
    const now = new Date();
    const startOfMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const endOfMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const stats = await prisma.usage.aggregate({
      where: {
        user_id,
        source: req.scope.source,
        created_at: { gte: startOfMonth, lt: endOfMonth },
      },
      _sum: { tokens_input: true, tokens_output: true, cost_usd: true },
      _count: true,
    });
    const total_tokens =
      (stats._sum.tokens_input || 0) + (stats._sum.tokens_output || 0);
    const estimated_cost_usd = Number(stats._sum.cost_usd || 0);
    const period = now.toISOString().slice(0, 7);

    res.json({
      success: true,
      data: {
        user_id,
        total_tokens,
        total_requests: stats._count,
        estimated_cost_usd: parseFloat(estimated_cost_usd.toFixed(6)),
        period,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

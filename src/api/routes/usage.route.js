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
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );

    const records = await prisma.usage.findMany({
      where: {
        user_id,
        created_at: { gte: startOfMonth, lte: endOfMonth },
      },
      select: { tokens_input: true, tokens_output: true, cost_usd: true },
    });

    const total_tokens = records.reduce(
      (acc, r) => acc + r.tokens_input + r.tokens_output,
      0,
    );
    const estimated_cost_usd = records.reduce(
      (acc, r) => acc + parseFloat(r.cost_usd),
      0,
    );
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    res.json({
      success: true,
      data: {
        user_id,
        total_tokens,
        total_requests: records.length,
        estimated_cost_usd: parseFloat(estimated_cost_usd.toFixed(6)),
        period,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

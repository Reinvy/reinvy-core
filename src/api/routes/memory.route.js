const router = require("express").Router();
const auth = require("../middlewares/auth.middleware");
const {
  getSession,
  getHistory,
  clearHistory,
} = require("../../core/memory/memoryEngine");
const { ValidationError } = require("../../utils/errors");

router.get("/:user_id", auth, async (req, res, next) => {
  try {
    const db = req.app.locals.prisma;
    const limit = Number(req.query.limit ?? 20);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new ValidationError("Limit must be 1–100");
    const session = await getSession(db, req.scope);
    const where = { user_id: session.owner, source: session.id };
    const [messages, total_messages, summary] = await Promise.all([
      getHistory(db, session, limit),
      db.conversation.count({ where }),
      db.summary.findUnique({ where: { user_id_source: where } }),
    ]);
    res.json({
      success: true,
      data: {
        messages,
        total_messages,
        summary: summary?.summary ?? null,
        user_id: session.owner,
        session_id: session.id,
      },
    });
  } catch (e) {
    next(e);
  }
});
router.delete("/:user_id", auth, async (req, res, next) => {
  try {
    await clearHistory(req.app.locals.prisma, req.scope);
    res.json({ success: true, message: "Memory cleared" });
  } catch (e) {
    next(e);
  }
});
module.exports = router;

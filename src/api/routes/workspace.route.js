const router = require("express").Router();
const auth = require("../middlewares/auth.middleware");
const {
  userRateLimit,
  serviceRateLimit,
} = require("../middlewares/rateLimit.middleware");
const { z } = require("zod");
const { action } = require("../../core/workspace");
const { ValidationError } = require("../../utils/errors");
const schema = z.object({
  action: z.enum([
    "new",
    "sessions",
    "models",
    "add",
    "list",
    "search",
    "remove",
    "done",
    "calculate",
    "export",
    "web",
    "transcribe",
    "speech",
    "faq",
    "unfaq",
  ]),
  kind: z.enum(["fact", "document", "task", "reminder"]).optional(),
  title: z.string().max(160).optional(),
  text: z.string().max(100000).default(""),
  id: z.string().uuid().optional(),
  repeat: z.enum(["daily", "weekly"]).optional(),
  zone: z.string().max(60).default("UTC"),
  due: z.string().max(50).optional(),
  moderator: z.boolean().optional(),
  audio: z.string().max(2800000).optional(),
  pdf: z.string().max(2700000).optional(),
});
router.post(
  "/",
  auth,
  serviceRateLimit,
  userRateLimit,
  async (req, res, next) => {
    try {
      const input = schema.safeParse(req.body);
      if (!input.success)
        throw new ValidationError("Invalid workspace request");
      const data = await action(req.app.locals.prisma, req.scope, input.data);
      res.json({ success: true, data });
    } catch (e) {
      next(e);
    }
  },
);
module.exports = router;

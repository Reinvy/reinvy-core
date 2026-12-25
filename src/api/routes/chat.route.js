const router = require("express").Router();
const { z } = require("zod");
const auth = require("../middlewares/auth.middleware");
const {
  serviceRateLimit,
  userRateLimit,
} = require("../middlewares/rateLimit.middleware");
const { processChat } = require("../../core/orchestrator/orchestrator");
const { ValidationError } = require("../../utils/errors");
const schema = z.object({
  message: z
    .string()
    .trim()
    .min(1)
    .max(4000)
    .refine((s) => !s.includes("\0")),
  model: z.string().max(100).optional(),
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/)
    .optional(),
  personality: z.enum(["friendly", "formal", "expert", "concise"]).optional(),
  options: z
    .object({
      max_context: z.number().int().min(1).max(50).optional(),
      temperature: z.number().min(0).max(2).optional(),
    })
    .optional(),
  temporary: z.boolean().optional(),
  research: z.boolean().optional(),
  image: z
    .string()
    .max(2800000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
    .optional(),
});
router.post(
  ["/", "/stream"],
  auth,
  serviceRateLimit,
  userRateLimit,
  async (req, res, next) => {
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const send = (event, data) => {
      if (!res.headersSent)
        res.set({
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "X-Accel-Buffering": "no",
        });
      res.write("event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n");
    };
    try {
      const parsed = schema.safeParse(req.body);
      const key = req.get("Idempotency-Key");
      if (
        !parsed.success ||
        (key && !/^[\w.:-]{1,128}$/.test(key)) ||
        (key && parsed.data.temporary)
      )
        throw new ValidationError("Invalid chat parameters");
      const stream = req.path === "/stream";
      const data = await processChat(
        req.app.locals.prisma,
        req.scope,
        parsed.data,
        {
          key,
          signal: controller.signal,
          onDelta: stream ? (text) => send("delta", { text }) : undefined,
        },
      );
      if (stream) {
        send("done", data);
        res.end();
      } else res.json({ success: true, data });
    } catch (e) {
      if (res.headersSent) {
        send("error", { code: e.code || "STREAM_FAILED" });
        res.end();
      } else next(e);
    }
  },
);
module.exports = router;

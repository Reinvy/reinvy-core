const express = require("express");
const { z } = require("zod");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const sanitizeMiddleware = require("../middlewares/sanitize.middleware");
const {
  userRateLimit,
  serviceRateLimit,
} = require("../middlewares/rateLimit.middleware");
const { processChat } = require("../../core/orchestrator/orchestrator");
const { ValidationError } = require("../../utils/errors");

const chatSchema = z.object({
  user_id: z.string().min(1, "user_id is required"),
  source: z.string().min(1, "source is required"),
  message: z.string().min(1, "message is required"),
  model: z.string().optional(),
  personality: z.enum(["friendly", "formal", "expert", "concise"]).optional(),
  language: z.string().optional(),
  options: z
    .object({
      max_context: z.number().int().min(1).max(50).optional(),
      response_style: z.string().optional(),
      temperature: z.number().min(0).max(2).optional(),
    })
    .optional(),
});

router.post(
  "/",
  authMiddleware,
  sanitizeMiddleware,
  serviceRateLimit,
  userRateLimit,
  async (req, res, next) => {
    try {
      const parsed = chatSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new ValidationError(parsed.error.errors[0].message));
      }

      const {
        user_id,
        source,
        message,
        model,
        personality,
        language,
        options,
      } = parsed.data;
      const { prisma, redis } = req.app.locals;

      const result = await processChat({
        user_id,
        source,
        message,
        model,
        personality,
        language,
        options,
        prisma,
        redis,
      });

      res.json({
        success: true,
        data: {
          reply: result.reply,
          model_used: result.model_used,
          tokens: result.tokens,
          session_id: result.session_id,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;

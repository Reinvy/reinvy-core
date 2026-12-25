const express = require("express");
const { z } = require("zod");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const { ValidationError } = require("../../utils/errors");
const config = require("../../config/config");

const configUpdateSchema = z
  .object({
    model: z
      .string()
      .refine((m) => config.MODELS.has(m))
      .optional(),
    personality: z.enum(["friendly", "formal", "expert", "concise"]).optional(),
    max_context: z.number().int().min(1).max(50).optional(),
    language: z
      .string()
      .regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/)
      .optional(),
  })
  .strict();

const DEFAULT_CONFIG = {
  model: config.DEFAULT_MODEL,
  personality: "friendly",
  max_context: 10,
  language: "id",
};

// GET /api/v1/config/:user_id
router.get("/:user_id", authMiddleware, async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const source = req.scope.room;
    const { prisma } = req.app.locals;

    const record = await prisma.userConfig.findUnique({
      where: { user_id_source: { user_id, source } },
    });

    const data = record
      ? {
          model: record.model,
          personality: record.personality,
          max_context: record.max_context,
          language: record.language,
        }
      : { ...DEFAULT_CONFIG };

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// PUT /api/v1/config/:user_id
router.put("/:user_id", authMiddleware, async (req, res, next) => {
  try {
    const { user_id } = req.params;
    const source = req.scope.room;
    const { prisma } = req.app.locals;

    const parsed = configUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new ValidationError(parsed.error.errors[0].message));
    }

    const updated = await prisma.userConfig.upsert({
      where: { user_id_source: { user_id, source } },
      update: parsed.data,
      create: { user_id, source, ...DEFAULT_CONFIG, ...parsed.data },
    });

    res.json({
      success: true,
      data: {
        model: updated.model,
        personality: updated.personality,
        max_context: updated.max_context,
        language: updated.language,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

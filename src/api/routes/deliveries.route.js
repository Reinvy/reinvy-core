const router = require("express").Router();
const { DateTime } = require("luxon");
const { SERVICE_KEYS } = require("../../config/config");
const { AuthError, ValidationError } = require("../../utils/errors");
const { randomUUID } = require("node:crypto");
const { z } = require("zod");

// Only a bot may claim deliveries for its own platform. Every claim has a short lease.
router.post("/", async (req, res, next) => {
  try {
    const source = SERVICE_KEYS.get(req.get("X-Service-Key"));
    if (!["telegram", "discord"].includes(source)) throw new AuthError();
    const db = req.app.locals.prisma;
    const scope = { room: source + ":dm", kind: "reminder" };
    const now = new Date();
    if (req.body.ack) {
      const parsed = z
        .object({ id: z.string().uuid(), lease: z.string().uuid() })
        .safeParse(req.body.ack);
      if (!parsed.success) throw new ValidationError();
      const { id, lease } = parsed.data;
      const where = { ...scope, id, lease, state: "due" };
      const item = await db.item.findFirst({ where });
      let update = { state: "done", lease: null, leaseUntil: null };
      if (item?.repeat) {
        const original = DateTime.fromJSDate(item.due, { zone: item.zone });
        const current = DateTime.fromJSDate(now, { zone: item.zone });
        const interval = item.repeat === "weekly" ? 7 : 1;
        const days =
          Math.floor(current.diff(original, "days").days / interval) * interval;
        let target = original.plus({ days: Math.max(0, days) });
        if (target <= current) target = target.plus({ days: interval });
        update = { ...update, state: "active", due: target.toJSDate() };
      }
      return res.json({
        success: true,
        data: await db.item.updateMany({ where, data: update }),
      });
    }
    const filter = {
      ...scope,
      state: "due",
      OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
    };
    const items = await db.item.findMany({
      where: filter,
      take: 5,
      orderBy: { due: "asc" },
    });
    const data = [];
    for (const { id, owner, content } of items) {
      const lease = randomUUID();
      const result = await db.item.updateMany({
        where: { ...filter, id },
        data: { lease, leaseUntil: new Date(Date.now() + 120000) },
      });
      if (result.count) data.push({ id, owner, content, lease });
    }
    res.json({ success: true, data });
  } catch (e) {
    next(e);
  }
});
module.exports = router;

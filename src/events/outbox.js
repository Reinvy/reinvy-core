const { createHmac } = require("node:crypto");
const { summarize } = require("../core/memory/summarizer");
const logger = require("../utils/logger");

async function deliver(event) {
  const url = process.env.EVENT_WEBHOOK;
  if (!url) return;
  const secret = process.env.EVENT_WEBHOOK_SECRET;
  if (!secret || new URL(url).protocol !== "https:")
    throw Error("Invalid webhook configuration");
  const body = JSON.stringify(event);
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", secret)
    .update(timestamp + "." + body)
    .digest("hex");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Reinvy-Signature": signature,
      "X-Reinvy-Timestamp": timestamp,
    },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error("Webhook unavailable");
}
async function tick(db, redis) {
  const due = await db.item.findMany({
    where: { kind: "reminder", state: "active", due: { lte: new Date() } },
    take: 30,
  });
  for (const item of due)
    await db.$transaction(async (tx) => {
      const claimed = await tx.item.updateMany({
        where: { id: item.id, state: "active" },
        data: { state: "due" },
      });
      if (claimed.count)
        await tx.outbox.create({
          data: {
            channel: "reinvy:reminder:due",
            payload: { id: item.id, owner: item.owner, room: item.room },
          },
        });
    });
  for (const event of await db.outbox.findMany({
    where: { attempts: { lt: 6 }, retryAt: { lte: new Date() } },
    take: 50,
    orderBy: { created: "asc" },
  })) {
    try {
      await deliver(event);
      await redis.publish(
        event.channel,
        JSON.stringify({ ...event.payload, event_id: event.id }),
      );
      await db.outbox.delete({ where: { id: event.id } });
      if (event.channel === "reinvy:usage:updated")
        await summarize(db, event.payload.session);
    } catch {
      await db.outbox.updateMany({
        where: { id: event.id },
        data: {
          attempts: { increment: 1 },
          retryAt: new Date(Date.now() + 10000 * 2 ** event.attempts),
        },
      });
      logger.warn("Background job failed", { id: event.id });
    }
  }
  await db.receipt.deleteMany({
    where: { created: { lt: new Date(Date.now() - 86400000) } },
  });
}
function start(db, redis) {
  async function run() {
    try {
      await tick(db, redis);
    } catch {
      logger.warn("Worker unavailable");
    }
    setTimeout(run, 5000).unref();
  }
  run();
}
module.exports = { start, tick };

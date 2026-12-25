const { AppError } = require("../../utils/errors");

async function getSession(db, { owner, room, name }) {
  const key = { owner, room, name };
  return db.session.upsert({
    where: { owner_room_name: key },
    create: key,
    update: { name },
  });
}
async function getHistory(db, session, limit) {
  const messages = await db.conversation.findMany({
    where: { user_id: session.owner, source: session.id },
    orderBy: { ordinal: "desc" },
    take: limit,
    select: { role: true, content: true, created_at: true },
  });
  return messages.reverse();
}
async function advance(tx, session) {
  const { count } = await tx.session.updateMany({
    where: { id: session.id, revision: session.revision },
    data: { revision: { increment: 1 } },
  });
  if (!count)
    throw new AppError(
      "Conversation changed. Please retry.",
      409,
      "SESSION_CHANGED",
    );
}
async function clearHistory(db, scope) {
  const session = await getSession(db, scope);
  const where = { user_id: session.owner, source: session.id };
  await db.$transaction(async (tx) => {
    await advance(tx, session);
    await tx.conversation.deleteMany({ where });
    await tx.summary.deleteMany({ where });
    await tx.receipt.deleteMany({ where: { session: session.id } });
    await tx.outbox.create({
      data: { channel: "reinvy:memory:cleared", payload: scope },
    });
  });
}
module.exports = { getSession, getHistory, clearHistory, advance };

const { getHistory } = require("../memory/memoryEngine");
async function getContext(db, session, limit) {
  const [messages, summary] = await Promise.all([
    getHistory(db, session, limit),
    db.summary.findUnique({
      where: { user_id_source: { user_id: session.owner, source: session.id } },
    }),
  ]);
  return {
    messages: messages.map(({ role, content }) => ({ role, content })),
    summary: summary?.summary,
  };
}
module.exports = { getContext };

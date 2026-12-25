const { complete } = require("../provider/providerLayer");
const { advance } = require("./memoryEngine");
const config = require("../../config/config");
const { calculateCost } = require("../token/costTracker");

async function summarize(db, id) {
  const session = await db.session.findUnique({ where: { id } });
  if (!session) return;
  const where = { user_id: session.owner, source: id };
  const count = await db.conversation.count({ where });
  if (count <= 60) return;
  const rows = await db.conversation.findMany({
    where,
    orderBy: { ordinal: "asc" },
    take: 20,
  });
  const prior = await db.summary.findUnique({
    where: { user_id_source: where },
  });
  const model = config.DEFAULT_MODEL;
  await require("../token/quota").checkBudget(db, {
    owner: session.owner,
    source: session.room.split(":")[0],
  });
  const { content, tokens } = await complete({
    model,
    messages: [
      {
        role: "system",
        content:
          "Summarize the following transcript and previous summary. Keep decisions and key facts.",
      },
      {
        role: "user",
        content: [
          prior?.summary,
          ...rows.map((x) => x.role + ": " + x.content),
        ].join("\n"),
      },
    ],
    options: { max_tokens: 500 },
  });
  const cost_usd = ["mock", "ollama"].includes(config.PROVIDER)
    ? 0
    : calculateCost({
        model,
        tokens_input: tokens.input,
        tokens_output: tokens.output,
      });
  await db.$transaction(async (tx) => {
    await advance(tx, session);
    const summary = content.slice(0, 4000);
    await tx.summary.upsert({
      where: { user_id_source: where },
      create: { ...where, summary },
      update: { summary },
    });
    await tx.conversation.deleteMany({
      where: { id: { in: rows.map((row) => row.id) } },
    });
    await tx.usage.create({
      data: {
        user_id: session.owner,
        source: session.room.split(":")[0],
        model,
        tokens_input: tokens.input,
        tokens_output: tokens.output,
        cost_usd,
      },
    });
  });
}
module.exports = { summarize };

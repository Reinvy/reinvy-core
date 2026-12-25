const { DateTime } = require("luxon");
const { ValidationError } = require("../utils/errors");
const config = require("../config/config");
const { getSession } = require("./memory/memoryEngine");

function calculate(text) {
  if (text.length > 120 || !/^[-+*/().\d\s]+$/.test(text))
    throw new ValidationError("Arithmetic only");
  try {
    const tree = require("mathjs").parse(text);
    tree.traverse((node) => {
      if (!(
        node.isConstantNode ||
        node.isParenthesisNode ||
        (node.isOperatorNode && ["+", "-", "*", "/"].includes(node.op))
      ))
        throw Error();
    });
    const value = tree.evaluate();
    if (!Number.isFinite(value)) throw Error();
    return value;
  } catch {
    throw new ValidationError("Invalid calculation");
  }
}

let activeParsers = 0;
async function readPdf(base64) {
  const { Worker } = require("node:worker_threads");
  if (activeParsers >= 2) throw new ValidationError("PDF processing busy");
  const worker = new Worker(require.resolve("./pdf.worker"), {
    workerData: base64,
    env: {},
    resourceLimits: {
      maxOldGenerationSizeMb: 128,
      maxYoungGenerationSizeMb: 16,
    },
  });
  activeParsers++;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () =>
        reject(new ValidationError("PDF extraction failed or exceeded limits"));
      timer = setTimeout(fail, 10000);
      worker.once("message", (result) =>
        result.failed ? fail() : resolve(result.text),
      );
      worker.once("error", fail);
      worker.once("exit", fail);
    });
  } finally {
    clearTimeout(timer);
    activeParsers--;
    await worker.terminate();
  }
}

async function search(db, { owner, room }, query) {
  const terms = [
    ...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []),
  ].slice(0, 20);
  const docs = await db.item.findMany({
    where: { owner: { in: [owner, "#shared"] }, room, kind: "document" },
    orderBy: { created: "desc" },
    take: 50,
  });
  const matches = [];
  for (const { id, title, content } of docs) {
    content.split("\f").forEach((page, index) => {
      for (let pos = 0; pos < page.length; pos += 800) {
        const text = page.slice(pos, pos + 960);
        const lower = text.toLowerCase();
        const score = terms.filter((t) => lower.includes(t)).length;
        if (score) matches.push({ id, title, page: index + 1, text, score });
      }
    });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 5);
}
async function action(
  db,
  scope,
  { action, kind, title, text, id, due, zone, pdf, repeat, audio, moderator },
) {
  const { owner, room } = scope;
  const where = { owner, room };
  switch (action) {
    case "web":
      return require("./tools").lookup(text);
    case "transcribe":
    case "speech":
      return require("./tools").audio(action, text, audio);
    case "faq":
    case "unfaq": {
      if (!moderator || scope.source === "api" || room.endsWith(":dm"))
        throw new ValidationError("Group administrator required");
      const shared = { owner: "#shared", room, kind: "document" };
      if (action === "unfaq") {
        if (!id) throw new ValidationError("Missing FAQ id");
        return db.item.deleteMany({ where: { ...shared, id } });
      }
      if (!text.trim() || text.length > 4000)
        throw new ValidationError("Invalid FAQ text");
      return db.item.create({
        data: { ...shared, title: text.slice(0, 80), content: text },
        select: { id: true, title: true },
      });
    }
    case "models":
      return { provider: config.PROVIDER, models: [...config.MODELS] };
    case "sessions":
      return db.session.findMany({
        where,
        take: 100,
        orderBy: { updated: "desc" },
      });
    case "new":
      return getSession(db, scope);
    case "search":
      return search(db, scope, text);
    case "calculate":
      return { value: calculate(text) };
    case "list":
      return db.item.findMany({
        where: { ...where, kind },
        orderBy: { created: "desc" },
        take: 50,
        select: {
          id: true,
          kind: true,
          title: true,
          repeat: true,
          due: true,
          state: true,
          created: true,
        },
      });
    case "remove":
    case "done": {
      if (!id) throw new ValidationError("Missing id");
      const filter = { ...where, id };
      return action === "remove"
        ? db.item.deleteMany({ where: filter })
        : db.item.updateMany({
            where: { ...filter, kind: { in: ["task", "reminder"] } },
            data: { state: "done" },
          });
    }
    case "export": {
      const sessions = await db.session.findMany({ where });
      const sources = sessions.map((s) => s.id);
      const filter = { user_id: owner, source: { in: sources } };
      return {
        sessions,
        items: await db.item.findMany({ where }),
        messages: await db.conversation.findMany({
          where: filter,
          orderBy: { ordinal: "asc" },
        }),
        summaries: await db.summary.findMany({ where: filter }),
      };
    }
    case "add": {
      if (!kind) throw new ValidationError("Missing kind");
      const content = pdf && kind === "document" ? await readPdf(pdf) : text;
      if (
        !content.trim() ||
        content.includes("\0") ||
        (kind !== "document" && content.length > 500)
      )
        throw new ValidationError("Invalid content");
      let at = null;
      if (kind === "reminder") {
        const dt = DateTime.fromISO(due || "", { zone });
        if (!dt.isValid || dt.toMillis() <= Date.now())
          throw new ValidationError(
            "Use a future ISO date and valid time zone",
          );
        at = dt.toJSDate();
      }
      if ((await db.item.count({ where: { ...where, kind } })) >= 50)
        throw new ValidationError("Maximum 50 entries per type");
      return db.item.create({
        data: {
          ...where,
          kind,
          title: title || content.slice(0, 100),
          content,
          due: at,
          zone,
          repeat,
        },
        select: { id: true, title: true, kind: true, due: true },
      });
    }
  }
}
module.exports = { action, search, calculate };

const test = require("node:test"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const opts = { skip: !process.env.RUN_INTEGRATION };
test(
  "reset during generation prevents old messages returning",
  opts,
  async (t) => {
    const { PrismaClient } = require("@prisma/client");
    const db = new PrismaClient();
    t.after(() => db.$disconnect());
    const { processChat } = require("../src/core/orchestrator/orchestrator");
    const { clearHistory } = require("../src/core/memory/memoryEngine");
    const scope = {
      owner: randomUUID(),
      room: "discord:dm",
      name: "default",
      source: "discord",
    };
    await assert.rejects(
      processChat(
        db,
        scope,
        { message: "a" },
        { onDelta: () => clearHistory(db, scope) },
      ),
      (e) => e.code === "SESSION_CHANGED",
    );
    assert.equal(
      await db.conversation.count({ where: { user_id: scope.owner } }),
      0,
    );
  },
);
test(
  "delivery leases, reminder recurrence, isolation across bot services",
  opts,
  async (t) => {
    const { PrismaClient } = require("@prisma/client");
    const db = new PrismaClient();
    t.after(() => db.$disconnect());
    const owner = randomUUID();
    const call = async (service, body = {}) => {
      const res = await fetch(
        process.env.CORE_TEST_URL + "/api/v1/deliveries",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Service-Key": service,
          },
          body: JSON.stringify(body),
        },
      );
      assert.equal(res.status, 200);
      return (await res.json()).data;
    };
    const item = await db.item.create({
      data: {
        owner,
        room: "telegram:dm",
        kind: "reminder",
        content: "ping",
        title: "ping",
        state: "due",
        repeat: "daily",
        due: new Date(Date.now() - 60000),
      },
    });
    t.after(() => db.item.delete({ where: { id: item.id } }));
    assert.equal(
      (await call("local-discord")).some((i) => i.id === item.id),
      false,
    );
    const responses = await Promise.all([
      call("local-telegram"),
      call("local-telegram"),
    ]);
    const match = responses.flat().filter((i) => i.id === item.id);
    assert.equal(match.length, 1);
    const ack = { id: item.id, lease: match[0].lease };
    assert.equal((await call("local-telegram", { ack })).count, 1);
    assert.equal((await call("local-telegram", { ack })).count, 0);
    const updated = await db.item.findUnique({ where: { id: item.id } });
    assert.equal(updated.state, "active");
    assert.ok(updated.due > new Date());
  },
);
test("calculator supports arithmetic and rejects non-arithmetic", () => {
  process.env.NODE_ENV = "test";
  process.env.SERVICE_KEYS ||= "api:test";
  process.env.DATABASE_URL ||= "test";
  process.env.REDIS_URL ||= "test";
  process.env.PROVIDER = "mock";
  const { calculate } = require("../src/core/workspace");
  assert.equal(calculate("15/3+1"), 6);
  assert.throws(() => calculate("1/0"));
  assert.throws(() => calculate("sqrt(4)"));
});

test("PDF upload extracts page text in the worker", async () => {
  const content = "BT /F1 12 Tf 10 50 Td (Reinvy test) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  pdf +=
    xref +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    pdf.length +
    "\n%%EOF\n";
  const db = {
    item: { count: async () => 0, create: async ({ data }) => data },
  };
  const { action } = require("../src/core/workspace");
  const result = await action(
    db,
    { owner: "7", room: "api:dm" },
    {
      action: "add",
      kind: "document",
      pdf: Buffer.from(pdf).toString("base64"),
    },
  );
  assert.match(result.content, /Reinvy test/);
});
test("long messages cannot push history beyond the token allowance", () => {
  const { limitMessages } = require("../src/core/context/windowLimiter");
  const short = { content: "ok" };
  assert.deepEqual(
    limitMessages([{ content: "x".repeat(400) }, short], 4, 20),
    [short],
  );
});

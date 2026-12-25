const test = require("node:test"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const base =
  (process.env.CORE_TEST_URL || "http://localhost:3101") + "/api/v1/";
const user_id = randomUUID();
function request(path, body, opts = {}) {
  return fetch(base + path, {
    method: opts.method || (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      "x-service-key": opts.service || "local-telegram",
      ...(opts.key ? { "idempotency-key": opts.key } : {}),
    },
    body: body && JSON.stringify(body),
  });
}
async function ok(path, body, opts) {
  const r = await request(path, body, opts);
  const result = await r.json();
  assert.equal(r.status, 200, JSON.stringify(result));
  return result.data ?? result;
}
test(
  "core with isolated Postgres, Redis and mock provider",
  { skip: !process.env.RUN_INTEGRATION },
  async () => {
    assert.equal((await ok("health")).status, "ok");
    assert.equal((await request("unknown")).status, 404);
    assert.equal(
      (await request("usage/" + user_id, null, { service: "wrong" })).status,
      401,
    );
    const scope = { user_id, source: "telegram" };
    const chat = { ...scope, message: "Mawar" };
    assert.equal(
      (await request("chat", { ...chat, source: "discord" })).status,
      401,
    );
    await ok("config/" + user_id, { language: "en" }, { method: "PUT" });
    assert.equal((await ok("config/" + user_id)).language, "en");
    const first = await ok("chat", chat, { key: "request1" });
    const duplicate = await ok("chat", chat, { key: "request1" });
    assert.deepEqual(duplicate, first);
    assert.equal(
      (
        await request(
          "chat",
          { ...chat, message: "other" },
          { key: "request1" },
        )
      ).status,
      409,
    );
    assert.equal((await ok("usage/" + user_id)).total_requests, 1);
    assert.equal(
      (await ok("usage/" + user_id, null, { service: "local-discord" }))
        .total_requests,
      0,
    );
    assert.equal(
      (await ok("chat", { ...chat, message: "lanjut" })).reply,
      "Mawar | lanjut",
    );
    assert.equal(
      (await ok("chat", { ...chat, room: "group.1", message: "grup" })).reply,
      "grup",
    );
    assert.equal(
      (await ok("chat", { ...chat, room: "group.2", message: "lain" })).reply,
      "lain",
    );
    assert.equal(
      (await ok("chat", { ...chat, temporary: true, message: "pribadi" }))
        .reply,
      "pribadi",
    );
    assert.equal(
      (await ok("memory/" + user_id + "?limit=1")).messages[0].content,
      "Mawar | lanjut",
    );
    await ok("memory/" + user_id, null, { method: "DELETE" });
    assert.equal((await ok("memory/" + user_id)).total_messages, 0);
    assert.equal(
      (await ok("memory/" + user_id + "?room=group.1")).total_messages,
      2,
    );
  },
);
test(
  "private knowledge and tasks",
  { skip: !process.env.RUN_INTEGRATION },
  async () => {
    const scope = { user_id: randomUUID() };
    const run = (action, args) =>
      ok("workspace", { ...scope, action, ...args });
    const doc = await run("add", {
      kind: "document",
      text: "Warna langit biru",
      title: "Cuaca",
    });
    assert.equal((await run("search", { text: "langit" }))[0].title, "Cuaca");
    assert.equal(
      (await run("search", { text: "langit", room: "group" })).length,
      0,
    );
    assert.equal((await run("remove", { id: doc.id, room: "group" })).count, 0);
    assert.equal((await run("remove", { id: doc.id })).count, 1);
    assert.equal((await run("search", { text: "langit" })).length, 0);
    assert.equal((await run("calculate", { text: "(2+3)*7" })).value, 35);
    const task = await run("add", {
      kind: "reminder",
      text: "Meeting",
      due: "2099-10-10T09:00",
      zone: "Asia/Jakarta",
    });
    assert.equal(task.due, "2099-10-10T02:00:00.000Z");
    assert.equal((await run("done", { id: task.id })).count, 1);
  },
);
test(
  "community FAQ is scoped to room and requires administrator",
  { skip: !process.env.RUN_INTEGRATION },
  async () => {
    const owner = randomUUID(),
      room = "group." + randomUUID();
    const faq = {
      action: "faq",
      room,
      user_id: owner,
      text: "Pelatihan hari Senin",
    };
    assert.equal((await request("workspace", faq)).status, 400);
    const { id } = await ok("workspace", { ...faq, moderator: true });
    const query = {
      action: "search",
      text: "pelatihan",
      user_id: randomUUID(),
      room,
    };
    assert.equal((await ok("workspace", query))[0].id, id);
    assert.deepEqual(await ok("workspace", { ...query, room: "dm" }), []);
    await ok("workspace", {
      action: "unfaq",
      user_id: owner,
      room,
      moderator: true,
      id,
    });
    assert.deepEqual(await ok("workspace", query), []);
  },
);
test(
  "shared user rate limit stops request 11",
  { skip: !process.env.RUN_INTEGRATION },
  async () => {
    const requestBody = { user_id: randomUUID(), action: "models" };
    for (let i = 0; i < 10; i++) await ok("workspace", requestBody);
    const res = await request("workspace", requestBody);
    assert.equal(res.status, 429);
    assert.ok(Number(res.headers.get("retry-after")) > 0);
  },
);

import test from "node:test";
import assert from "node:assert/strict";
import { createDisplayCache } from "../lib/display-cache.js";
import { createActivityQueue } from "../lib/activity-queue.js";
import { parseActivity, recordActivity } from "../lib/activity.js";
import { personalSync } from "../lib/personal-sync.js";
import { applyChanges } from "../lib/record-changes.js";
import { replaceRating } from "../lib/quality.js";

test("overlapping list reads share a load, expire and retry failures", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1 });
  const cache = createDisplayCache();
  let calls = 0;
  const read = () => cache.read("catalog", async () => ++calls);
  assert.deepEqual(await Promise.all([read(), read(), read()]), [1, 1, 1]);
  t.mock.timers.tick(9999);
  assert.equal(await read(), 1);
  t.mock.timers.tick(1);
  assert.equal(await read(), 2);
  cache.invalidate("catalog");
  await assert.rejects(cache.read("catalog", () => { throw new Error("offline"); }));
  assert.equal(await read(), 3);
});

test("a late response cannot repopulate a cache invalidated by a write", async () => {
  const cache = createDisplayCache();
  let finish;
  const response = new Promise(resolve => { finish = resolve; });
  const old = cache.read("activity", () => response);
  cache.invalidate("activity");
  assert.equal(await cache.read("activity", () => "fresh"), "fresh");
  finish("stale");
  await old;
  assert.equal(await cache.read("activity", () => "unexpected"), "fresh");
});

test("a quick original click and detail view write once but keep separate counters", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const account = { id: "user", name: "甲" };
  const view = { kind: "view", id: "one" };
  const open = { kind: "open", id: "one" };
  const events = [];
  const queue = createActivityQueue(async event => { events.push(parseActivity(event)); return "done"; });
  const detail = queue.track(view);
  assert.equal(queue.track(view), detail);
  t.mock.timers.tick(300);
  const result = queue.track(open);
  assert.deepEqual(await Promise.all([detail, result]), ["done", "done"]);
  t.mock.timers.tick(1000);
  assert.deepEqual(events, [{ kind: "view-open", id: "one" }]);
  const time = 100000;
  for (const initial of [[], recordActivity([], account, view, time - 1000),
    recordActivity([], account, open, time - 1000)]) {
    const updated = recordActivity(initial, account, events[0], time);
    assert.deepEqual([updated[0].views, updated[0].opens], [1, 1]);
    assert.equal(recordActivity(updated, account, events[0], time + 100), updated);
  }
  assert.throws(() => parseActivity({ ...events[0], viewer: "other" }));
});

test("different articles, timers and pagehide flush pending views exactly once", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const events = [];
  const queue = createActivityQueue(async event => events.push(event));
  const a = queue.track({ id: "a", kind: "view" });
  const b = queue.track({ id: "b", kind: "open" });
  const c = queue.track({ id: "c", kind: "view" });
  t.mock.timers.tick(400);
  const d = queue.track({ id: "d", kind: "view" });
  queue.flush();
  queue.flush();
  t.mock.timers.tick(1000);
  await Promise.all([a, b, c, d]);
  assert.deepEqual(events.map(e => [e.id, e.kind]), [["a", "view"], ["b", "open"], ["c", "view"], ["d", "view"]]);
});

test("site visits are coalesced within a tab, without suppressing retries or a new Beijing day", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-01-01T23:40:00+08:00") });
  let calls = 0;
  const queue = createActivityQueue(async () => { if (++calls === 1) throw new Error("retry"); });
  const visit = () => queue.track({ kind: "visit" });
  await assert.rejects(visit());
  await Promise.all([visit(), visit()]);
  await visit();
  assert.equal(calls, 2);
  t.mock.timers.tick(15 * 60000);
  await visit();
  assert.equal(calls, 3);
  t.mock.timers.tick(5 * 60000);
  await visit();
  assert.equal(calls, 4);
});

test("identical reviews and repeated withdrawals do not trigger storage writes", () => {
  const old = { verdict: "recommend", reasons: ["讲解清楚", "示例实用"] };
  const legacy = replaceRating([], "doc", "user", old);
  const rating = { ...old, name: "甲", at: 100 };
  const rows = replaceRating(legacy, "doc", "user", rating);
  assert.notEqual(rows, legacy);
  assert.equal(replaceRating(rows, "doc", "user", { ...rating, reasons: [...rating.reasons].reverse(), at: 200 }), rows);
  assert.notEqual(replaceRating(rows, "doc", "user", { ...rating, reasons: [] }), rows);
  assert.equal(replaceRating(rows, "doc", "other", null), rows);
});

async function setupPersonal(t, beforeWrite) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 100000 });
  const tick = async ms => {
    t.mock.timers.tick(ms);
    await new Promise(resolve => setImmediate(resolve));
  };
  const storage = new Map();
  const globals = {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), { visibilityState: "visible" }),
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
  };
  let client;
  t.after(() => client?.close());
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const calls = { writes: [], reads: 0 };
  let records = [];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    if (!opts.body) {
      calls.reads++;
      return { ok: true, json: async () => ({ records }) };
    }
    const changes = JSON.parse(opts.body);
    calls.writes.push(changes);
    await beforeWrite?.(calls.writes.length);
    const result = applyChanges(records, changes);
    records = result.records;
    return { ok: true, json: async () => result };
  });
  let state;
  client = personalSync("test", value => { state = value; });
  await tick(0);
  return { client, tick, calls, storage, snapshot: () => state };
}

test("personal sync batches focus checks and bookmarks but flushes immediately on exit", async t => {
  const { client, tick, calls, storage } = await setupPersonal(t);
  const { writes } = calls;
  assert.equal(calls.reads, 1);
  for (let i = 0; i < 5; i++) {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    client.recheck();
  }
  await tick(14999);
  assert.equal(calls.reads, 1);
  await tick(1);
  await tick(30000);
  assert.equal(calls.reads, 2); // No periodic polling.
  client.update("one", { saved: true });
  client.update("two", { saved: true });
  await tick(299);
  assert.equal(writes.length, 0);
  await tick(1);
  assert.equal(writes[0].length, 2);
  client.update("one", { note: "blur" });
  await client.flush();
  assert.equal(writes[1][0].note, "blur");
  client.update("two", { note: "hide" });
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("pagehide"));
  await tick(30000);
  assert.equal(writes[2][0].note, "hide");
  assert.equal(writes.length, 3);
  assert.equal(storage.size, 0);
});

test("notes are durable locally on input and sync five seconds after the last edit", async t => {
  const { client, tick, calls, storage, snapshot } = await setupPersonal(t);
  const text = "第一段\n\n第二段\n\n".repeat(1000);
  client.update("one", { note: "草稿" });
  await tick(4999);
  client.update("one", { note: text });
  assert.equal(JSON.parse(storage.values().next().value).note, text);
  assert.equal(snapshot().pending.one, "waiting");
  await tick(4999);
  assert.equal(calls.writes.length, 0);
  await tick(1);
  assert.equal(calls.writes[0][0].note, text);
  assert.equal(snapshot().pending.one, undefined);
  assert.equal(storage.size, 0);
  await client.flush();
  await tick(30000);
  assert.equal(calls.writes.length, 1);
});

test("ten minutes of continuous typing saves every 30 seconds, even with a focus check queued", async t => {
  const { client, tick, calls } = await setupPersonal(t);
  client.recheck();
  for (let i = 1; i <= 600; i++) {
    client.update("one", { note: "多段文字\n".repeat(i) });
    if (i % 10 === 0) client.recheck();
    await tick(1000);
    assert.equal(calls.writes.length, Math.floor(i / 30));
  }
  assert.equal(calls.reads, 1);
  assert.equal(calls.writes.length, 20);
  assert.equal(calls.writes.at(-1)[0].note, "多段文字\n".repeat(600));
});

test("a slow save keeps the next edit's timer unless a manual flush was requested", async t => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const { client, tick, calls, snapshot } = await setupPersonal(t, n => [first, second][n - 1]?.promise);
  client.update("one", { note: "甲" });
  await tick(5000);
  assert.equal(snapshot().pending.one, "saving");
  client.update("one", { note: "乙" });
  first.resolve();
  await tick(0);
  assert.equal(snapshot().pending.one, "waiting");
  await tick(4999);
  assert.equal(calls.writes.length, 1);
  await tick(1);
  assert.equal(calls.writes.length, 2);
  client.update("one", { note: "丙" });
  client.flush();
  client.flush();
  second.resolve();
  await tick(0);
  assert.deepEqual(calls.writes[2], [{ id: "one", note: "丙", revision: 2 }]);
  await tick(30000);
  assert.equal(calls.writes.length, 3);
  assert.equal(snapshot().records.one.note, "丙");
});

test("failed saves retain local drafts and reconnect sends the latest text only once", async t => {
  const { client, tick, calls, storage, snapshot } = await setupPersonal(t, n => {
    if (n === 1) throw new Error("Offline");
  });
  client.update("one", { note: "途中" });
  await client.flush();
  assert.ok(snapshot().error);
  assert.equal(storage.size, 1);
  client.update("one", { note: "完成" });
  window.dispatchEvent(new Event("online"));
  await tick(0);
  assert.equal(snapshot().error, "");
  assert.equal(calls.writes[1][0].note, "完成");
  assert.equal(storage.size, 0);
  await tick(30000);
  assert.equal(calls.writes.length, 2);
});

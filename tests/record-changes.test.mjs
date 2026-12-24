import test from "node:test";
import assert from "node:assert/strict";
import { applyChanges, validateChanges } from "../lib/record-changes.js";

const first = { id: "routes", saved: true, importSaved: true, note: "初稿", revision: 0 };
const update = (rows, ...items) => applyChanges(rows, validateChanges(items));

test("only per-source bookmarks and versioned personal notes can be submitted", () => {
  assert.ok(validateChanges([{ id: "windows", note: "云".repeat(10000), revision: 0 }]));
  for (const value of [null, {}, [], [first, first], [null], [{ id: "routes" }],
    [{ ...first, account: "other" }], [{ ...first, opened: 1 }], [{ ...first, saved: 1 }],
    [{ ...first, id: "../catalog" }], [{ ...first, saved: false }], [{ id: "routes", note: "x" }],
    [{ ...first, revision: -1 }], [{ ...first, note: "云".repeat(10001) }]]) {
    assert.throws(() => validateChanges(value), { status: 400 });
  }
});

test("repeat imports are idempotent and cannot resurrect removed bookmarks or cleared notes", () => {
  const initial = update([], first).records;
  assert.deepEqual(initial, [{ id: "routes", saved: true, note: "初稿", revision: 1 }]);
  assert.equal(update(initial, first).records, initial);
  const cleared = update(initial, { id: "routes", saved: false, note: "", revision: 1 }).records;
  const stale = update(cleared, first);
  assert.equal(stale.records, cleared);
  assert.deepEqual(stale.conflicts, ["routes"]);
  assert.deepEqual(cleared, [{ id: "routes", saved: false, note: "", revision: 2 }]);
  assert.equal(update(cleared, { id: "routes", saved: true }).records[0].saved, true);
});

test("a stale note cannot overwrite another device, while unrelated changes still apply", () => {
  const base = update([], first).records;
  const phone = update(base, { id: "routes", note: "手机", revision: 1 }).records;
  const desktop = update(phone, { id: "routes", note: "电脑", revision: 1, saved: false },
    { id: "offline", saved: true });
  assert.deepEqual(desktop.conflicts, ["routes"]);
  assert.deepEqual(desktop.records, [
    { id: "routes", note: "手机", revision: 2, saved: false },
    { id: "offline", saved: true },
  ]);
  const resolved = update(desktop.records, { id: "routes", note: "合并版", revision: 2 });
  assert.equal(resolved.records[0].note, "合并版");
  assert.equal(resolved.records[0].revision, 3);
  assert.equal(base[0].note, "初稿");
  assert.deepEqual(resolved.conflicts, []);
});

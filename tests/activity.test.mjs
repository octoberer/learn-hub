import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseActivity, readers, recordActivity, overview, withReaders } from "../lib/activity.js";
import { isAdmin } from "../lib/admin.js";
import { safeReturnPath } from "../lib/paths.js";
import { normalizeRating, ratingDetail, replaceRating } from "../lib/quality.js";

const a = { id: "first-id", name: "小林" };
const b = { id: "second-id", name: "小林" };
const now = Date.parse("2026-01-15T00:01:00+08:00");
const day = 86400000;
const view = { kind: "view", id: "one" };
const open = { kind: "open", id: "one" };
const curated = [{ id: "one", question: "问题一" }, { id: "two", title: "问题二" }];

test("only explicitly configured stable identities have overview access", () => {
  const hash = createHash("sha256").update(a.id).digest("hex");
  assert.equal(isAdmin(a, " , " + hash), true);
  for (const user of [b, null, {}, { name: hash }]) assert.equal(isAdmin(user, hash), false);
  assert.equal(isAdmin(a, ""), false);
  assert.equal(isAdmin(a, a.id), false);
  assert.equal(safeReturnPath("/overview"), "/overview");
  assert.equal(safeReturnPath("/overview/anything"), "/");
});

test("only accepts known actions and never accepts client identity, counts or timestamps", () => {
  for (const bad of [null, {}, [], { kind: "visit", id: "one" }, { kind: "unknown" },
    { ...view, id: "../two" }, { ...open, id: null }, { ...view, name: a.name },
    { ...view, viewer: a.id }, { ...view, at: now }, { ...open, opens: 100 }]) {
    assert.throws(() => parseActivity(bad), { status: 400 });
  }
  assert.deepEqual(parseActivity(view), view);
  assert.deepEqual(parseActivity({ kind: "visit" }), { kind: "visit", id: null });
  assert.throws(() => normalizeRating({ verdict: "recommend", name: a.name }), { status: 400 });
});

test("deduplicates rapid visits, keeps identical names separate and never serializes account IDs", () => {
  const first = recordActivity([], a, view, now);
  assert.equal(recordActivity(first, a, view, now + 9999), first);
  let rows = recordActivity(first, a, open, now + 1000);
  rows = recordActivity(rows, a, view, now + 10000);
  rows = recordActivity(rows, b, open, now + 11000);
  rows = recordActivity(rows, { id: "third", name: "小李" }, { ...view, id: "two" }, now);
  assert.deepEqual(readers(rows, "one"), [a.name, b.name]);
  assert.deepEqual(readers(rows, "two"), ["小李"]);
  const people = overview(rows, curated, [], [], 7, now + 12000);
  assert.equal(people.length, 3);
  assert.deepEqual(people.map(p => [p.items[0].views, p.items[0].opens]), [[0, 1], [2, 1], [1, 0]]);
  assert.doesNotMatch(JSON.stringify(people), /first-id|second-id|viewer|third/);
});

test("lists show unique readers per source, newest first, without leaking site visits or identities", () => {
  const c = { id: "other-id", name: "小李" };
  const docs = [...curated, { id: "upload" }];
  let rows = recordActivity([], a, view, now);
  rows = recordActivity(rows, b, open, now + 1);
  rows = recordActivity(rows, a, open, now + 2);
  rows = recordActivity(rows, c, view, now + 3);
  rows = recordActivity(rows, a, { ...view, id: "upload" }, now + 4);
  rows = recordActivity(rows, { id: "guest", name: "访客" }, parseActivity({ kind: "visit" }), now);
  rows = recordActivity(rows, { id: "gone", name: "已移除" }, { ...view, id: "deleted" }, now);
  const list = withReaders(docs, rows.toReversed(), a.id);
  assert.deepEqual(list.map(s => s.readers), [[c.name, a.name, b.name], [], [a.name]]);
  assert.deepEqual(list[0].readers, readers(rows, "one"));
  assert.doesNotMatch(JSON.stringify(list), /访客|已移除|first-id|viewer|other-id|opens|viewAt/);
  assert.equal(withReaders(docs, null, a.id)[0].readers, null);
  assert.deepEqual(withReaders(docs, [], a.id)[0].readers, []);
  assert.equal(docs[0].readers, undefined);
});

test("read status follows the signed-in account's original clicks, even for identical names", () => {
  const flags = (rows, account) => withReaders(curated, rows, account.id).map(item => item.openedByMe);
  let rows = recordActivity([], a, view, now);
  rows = recordActivity(rows, b, open, now + 1);
  assert.deepEqual(flags(rows, a), [false, false]);
  assert.deepEqual(flags(rows, b), [true, false]);
  rows = recordActivity(rows, a, { kind: "view-open", id: "two" }, now + 2);
  assert.deepEqual(flags(rows, a), [false, true]);
  assert.deepEqual(flags(rows, b), [true, false]);
  rows = recordActivity(rows, a, { ...view, id: "two" }, now + 40 * day);
  assert.deepEqual(flags(rows, a), [false, true]);
  assert.deepEqual(flags(null, a), [null, null]);
  assert.deepEqual(flags([], a), [false, false]);
  assert.equal(curated[0].openedByMe, undefined);
});

test("recent windows include today in Beijing, visits without reads, and all-time totals survive compaction", () => {
  let rows = [];
  for (let n = 40; n >= 0; n--) rows = recordActivity(rows, a, view, now - n * day);
  assert.equal(rows[0].days.length, 30);
  rows = recordActivity(rows, a, open, now - 6 * day - 120000);
  rows = recordActivity(rows, b, parseActivity({ kind: "visit" }), now - 60);
  const list = period => overview(rows, curated, [], [], period, now);
  const item = period => list(period)[0].items[0];
  assert.equal(item(0).views, 41);
  assert.equal(item(30).views, 30);
  assert.equal(item(7).views, 7);
  assert.equal(item(7).opens, 0);
  assert.equal(item(30).opens, 1);
  assert.deepEqual(list(7)[1], { name: b.name, at: now - 60, items: [] });
});

test("historical votes count without attribution and only current published items appear", () => {
  const old = { verdict: "issue", reasons: ["链接失效"] };
  const current = { verdict: "recommend", reasons: ["示例实用"] };
  const rows = replaceRating([], "one", a.id, old);
  const activity = recordActivity([], a, view, now);
  assert.deepEqual(ratingDetail(rows, b.id).reviews, []);
  assert.equal(ratingDetail(rows, a.id).total, 1);
  assert.equal(overview(activity, curated, [], rows, 7, now)[0].items[0].rating, undefined);
  const updated = replaceRating(rows, "one", a.id, { ...current, name: a.name, at: now });
  assert.deepEqual(ratingDetail(updated, b.id).reviews, [{ name: a.name, ...current, mine: false }]);
  assert.equal(ratingDetail(updated, a.id).reviews[0].mine, true);
  assert.equal(ratingDetail(replaceRating(updated, "one", a.id, null), b.id).reviews.length, 0);
  const uploads = [{ id: "file", title: "文件", uploaded: new Date(now).toISOString(),
    author: a.name, owner: a.id, ratings: [{ ...updated[0], id: "file" }] }];
  const views = recordActivity(activity, a, { ...open, id: "file" }, now);
  const items = overview(views, curated, uploads, updated, 7, now)[0].items;
  assert.equal(items.length, 2);
  assert.deepEqual(items.find(i => i.uploaded).rating, current);
  assert.deepEqual(overview(views, curated, [], [], 7, now)[0].items.map(i => i.id), ["one"]);
  assert.deepEqual(overview(views, curated, [], updated, 7, now + 8 * day), [{ name: a.name, at: 0, items: [] }]);
});

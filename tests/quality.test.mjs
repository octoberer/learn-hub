import test from "node:test";
import assert from "node:assert/strict";
import { matchesQuality, normalizeRating, ratingDetail, replaceRating, summarize } from "../lib/quality.js";

const a = normalizeRating({ verdict: "recommend", reasons: ["讲解清楚", "示例实用"] });
const b = normalizeRating({ verdict: "issue", reasons: ["内容过时"] });

test("validate each quality verdict and its reasons without accepting identity or counts", () => {
  assert.deepEqual(normalizeRating({ verdict: "reference" }), { verdict: "reference", reasons: [] });
  for (const input of [null, {}, [], { verdict: "fake" }, { ...a, voter: "someone" }, { ...b, counts: {} },
    { ...b, reasons: ["讲解清楚"] }, { ...a, reasons: ["讲解清楚", "讲解清楚"] }, { ...b, reasons: "内容过时" },
    { ...a, reasons: ["__proto__"] }, { ...a, reasons: null }]) {
    assert.throws(() => normalizeRating(input), { status: 400 });
  }
});

test("one vote per source and account, reversible and private even across repeated submissions", () => {
  let rows = replaceRating([], "one", "alice", a);
  rows = replaceRating(rows, "one", "alice", a);
  rows = replaceRating(rows, "two", "alice", b);
  rows = replaceRating(rows, "one", "bob", b);
  assert.equal(rows.length, 3);
  const view = user => summarize(rows.filter(r => r.id === "one"), user);
  assert.deepEqual(view("alice"), {
    total: 2, counts: { recommend: 1, reference: 0, issue: 1 },
    reasons: { "讲解清楚": 1, "示例实用": 1, "内容过时": 1 }, mine: a,
  });
  assert.equal(view("other").mine, null);
  assert.doesNotMatch(JSON.stringify(view("other")), /alice|bob|voter/);
  assert.ok(matchesQuality(view("bob"), "有人推荐") && matchesQuality(view("bob"), "有人反馈问题"));
  assert.ok(matchesQuality(view("bob"), "我已评价") && !matchesQuality(view("other"), "我已评价"));
  rows = replaceRating(rows, "one", "bob", a);
  assert.deepEqual(view("bob").reasons, { "讲解清楚": 2, "示例实用": 2 });
  assert.ok(!matchesQuality(view("bob"), "有人反馈问题"));
  rows = replaceRating(rows, "one", "alice", null);
  rows = replaceRating(rows, "one", "alice", null);
  assert.equal(view("alice").total, 1);
  assert.equal(view("alice").mine, null);
  rows = replaceRating(rows, "one", "bob", null);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "two");
  assert.ok(matchesQuality(view("alice"), "暂无评价"));
  assert.ok(!matchesQuality(null, "暂无评价"));
});

test("custom reviews can stand alone, be amended and be cleared without adding votes", () => {
  const review = normalizeRating({ comment: "  第一段\n举例清楚  " });
  assert.deepEqual(review, { verdict: null, reasons: [], comment: "第一段\n举例清楚" });
  const initial = replaceRating([], "one", "alice", { ...review, name: "作者", at: 1 });
  assert.equal(ratingDetail(initial, "alice").mine.comment, review.comment);
  assert.equal(ratingDetail(initial, "bob").reviews[0].comment, review.comment);
  assert.doesNotMatch(JSON.stringify(summarize(initial, "bob")), /第一段/);
  const edited = replaceRating(initial, "one", "alice", { ...initial[0], comment: "修订" });
  assert.equal(edited[0].comment, "修订");
  assert.equal(edited.length, 1);
  assert.equal(replaceRating(edited, "one", "alice", a)[0].comment, undefined);
  for (const input of [{ comment: " " }, { comment: 8 }, { comment: "x".repeat(1001) },
    { comment: "abc", reasons: ["讲解清楚"] }, { verdict: "fake", comment: "abc" }]) {
    assert.throws(() => normalizeRating(input), { status: 400 });
  }
});

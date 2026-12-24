import test from "node:test";
import assert from "node:assert/strict";
import { sources } from "../content/library.js";
import { editions } from "../content/editions.js";
import { currentWeek, editionSources, isWeek, weekLabel } from "../lib/weeks.js";
import { safeReturnPath } from "../lib/paths.js";

test("the week switches at Monday midnight in Shanghai across year boundaries", () => {
  assert.equal(currentWeek(new Date("2027-01-03T15:59:59Z")), "2026-12-28");
  assert.equal(currentWeek(new Date("2027-01-03T16:00:00Z")), "2027-01-04");
  assert.equal(weekLabel("2026-12-28", "2027-01-04"), "上周 · 2026/12/28 – 2027/01/03");
  assert.equal(weekLabel("2027-01-04", "2027-01-04"), "本周 · 2027/01/04 – 01/10");
  assert.equal(weekLabel("all", "2027-01-04"), "全部收录周");
});

test("each archive references unique catalog IDs and accounts for every selection", () => {
  const catalog = new Map(sources.map(source => [source.id, source]));
  const weeks = editions.map(issue => issue.week);
  assert.deepEqual(weeks, [...new Set(weeks)].sort().reverse());
  for (const { week, recent, community } of editions) {
    assert.ok(isWeek(week) && week !== "all", week);
    for (const list of [recent, community]) {
      assert.equal(list.length, new Set(list).size, week);
      for (const id of list) assert.ok(catalog.get(id)?.published, id);
    }
    for (const id of community) assert.ok(catalog.get(id).community, id);
  }
  const recent = editionSources(sources, editions, "all", "recent");
  const community = editionSources(sources, editions, "all", "community");
  for (const source of sources) {
    if (source.community) assert.ok(community.includes(source), source.id);
    else if (source.published) assert.ok(recent.includes(source), source.id);
  }
});

test("selection follows the collection week, retaining previous weeks, order and distinct columns", () => {
  const old = { id: "old", published: "2010-03-11", checked: "2026-12-24" };
  const fresh = { id: "fresh", published: "2026-12-27" };
  const catalog = [old, fresh];
  const issues = [
    { week: "2026-12-28", recent: ["fresh"], community: ["fresh", "old"] },
    { week: "2026-12-21", recent: [], community: ["old"] },
  ];
  assert.deepEqual(editionSources(catalog, issues, "2026-12-28", "recent"), [fresh]);
  assert.deepEqual(editionSources(catalog, issues, "2026-12-21", "community"), [old]);
  assert.deepEqual(editionSources(catalog, issues, "2027-01-04", "community"), []);
  assert.deepEqual(editionSources(catalog, issues, "all", "community"), [fresh, old]);
  assert.deepEqual(editionSources([old], issues, "2026-12-28", "community"), [old]);
});

test("sign-in preserves only canonical archive links", () => {
  for (const path of ["/recent?week=2026-12-21", "/community?week=all", "/community?week=2026-12-28"]) {
    assert.equal(safeReturnPath(path), path);
  }
  for (const path of ["/recent?week=2026-12-22", "/recent?week=2026-02-30", "/community?week=all&next=//example.org",
    "/community?week=all#escape", "/recent?week=2026-12-21\n", "/android?week=all", "/community?week=//example.org"]) {
    assert.equal(safeReturnPath(path), "/", path);
  }
});

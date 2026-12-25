import test from "node:test";
import assert from "node:assert/strict";
import { sources, topics } from "../content/library.js";
import { mowerSources } from "../content/mower-sources.js";
import { ancestors, knowledge, topicTree } from "../content/knowledge.js";
import { mowerHref, mowerPart, mowerParts, mowerPartsFor, mowerPath, mowerSourceIds } from "../content/mower.js";
import { connections, filterSources, relationTypes } from "../lib/library.js";
import { safeReturnPath } from "../lib/paths.js";

test("map questions have unique links and complete answers", () => {
  assert.equal(new Set(mowerParts.map(mowerHref)).size, mowerParts.length);
  for (const part of mowerParts) {
    assert.match(part.id, /^[a-z][a-z-]+$/);
    assert.ok(part.name && part.prompt && part.question && part.cue, part.id);
  }
});

test("topics have one path, and search preserves all levels without unrelated peers", () => {
  for (const topic of knowledge) {
    assert.equal(knowledge.filter((t) => t.id === topic.id).length, 1);
    assert.equal(ancestors(topic).at(-1)?.id, topic.parentId);
  }
  const topics = [
    ...knowledge,
    { id: "dock", parentId: "charging", name: "预约充电位" },
    { id: "other", name: "其他" },
  ].map((t) => ({ ...t, available: true }));
  assert.deepEqual(
    ancestors(topics.at(-2), topics).map((t) => t.id),
    ["mower", "charging"],
  );
  const result = topicTree(topics, "预约充电位");
  assert.deepEqual(
    result.map((t) => t.id),
    ["mower"],
  );
  assert.deepEqual(
    result[0].children.map((t) => t.id),
    ["charging"],
  );
  assert.equal(result[0].children[0].children[0].id, "dock");
  assert.equal(topicTree(topics).length, 2);
  assert.equal(topicTree(topics, "不存在此专题").length, 0);
  assert.throws(() => ancestors({ parentId: "other" }, [{ id: "other", parentId: "other" }]));
});

test("each depth topic belongs to a specific mower question and uses its published sources", () => {
  const children = knowledge.filter((t) => t.mowerPartId);
  for (const [id, part] of [
    ["charging", "coverage"],
    ["feedback", "app"],
    ["assignment", "fleet"],
  ]) {
    assert.equal(children.find((t) => t.id === id)?.mowerPartId, part, id);
  }
  for (const child of children) {
    const parent = mowerPart(child.mowerPartId);
    assert.ok(parent && child.preview && child.question && child.sources.length);
    assert.ok(child.sources.every((id) => parent.sources.includes(id)));
  }
});

test("the guide reuses catalog records and supports links in both directions", () => {
  const catalog = new Map(sources.map((source) => [source.id, source]));
  for (const part of mowerParts) {
    assert.ok(part.sources.length);
    assert.equal(new Set(part.sources).size, part.sources.length);
    for (const id of part.sources) {
      assert.ok(catalog.has(id), id);
      assert.ok(mowerPartsFor(catalog.get(id)).includes(part));
    }
  }
  for (const source of mowerSources) {
    assert.ok(mowerSourceIds.has(source.id));
    assert.equal(catalog.get(source.id), source);
    assert.ok(filterSources(sources, topics, { query: source.label }).includes(source));
    for (const [id, , type] of source.related) {
      assert.ok(relationTypes.includes(type));
      assert.ok(connections(catalog.get(id), sources).some((link) => link.id === source.id));
    }
  }
});

test("shared references and direct member links appear once per relevant branch", () => {
  const dock = sources.find((source) => source.id === "charging-dock");
  const expected = [mowerPart("coverage"), mowerPart("fleet")];
  assert.deepEqual(mowerPartsFor(dock), expected);
  const member = { id: "u-demo", uploaded: "2026-12-24", topics: dock.topics, related: [] };
  assert.deepEqual(mowerPartsFor(member), []);
  member.related = [["charging-dock"], ["rmf"]];
  assert.deepEqual(mowerPartsFor(member), expected);
  assert.ok(!mowerSourceIds.has(member.id));
});

test("sign-in accepts only the guide and its canonical branch URLs", () => {
  assert.equal(safeReturnPath(mowerPath), mowerPath);
  for (const part of mowerParts) {
    assert.equal(safeReturnPath(mowerHref(part)), mowerPath + "?part=" + part.id);
  }
  for (const suffix of [
    "?part=unknown",
    "?part=fleet&next=//example.org",
    "/../overview",
    "?part=fleet#anchor",
    "?part=fleet%0a",
  ]) {
    assert.equal(safeReturnPath(mowerPath + suffix), "/");
  }
});

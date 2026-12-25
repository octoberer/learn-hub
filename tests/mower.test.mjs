import test from "node:test";
import assert from "node:assert/strict";
import { sources, topics } from "../content/library.js";
import { mowerSources } from "../content/mower-sources.js";
import { knowledge } from "../content/knowledge.js";
import { mowerHref, mowerPart, mowerParts, mowerPartsFor, mowerPath, mowerSourceIds } from "../content/mower.js";
import { connections, filterSources, relationTypes } from "../lib/library.js";
import { safeReturnPath } from "../lib/paths.js";

test("all mower branches are reachable by following meaningful questions", () => {
  const reached = new Set([mowerParts[0]]);
  for (const part of reached) {
    assert.match(part.id, /^[a-z][a-z-]+$/);
    assert.ok(part.name && part.prompt && part.question && part.cue, part.id);
    assert.ok(part.links.length >= 2);
    assert.equal(new Set(part.links.map(([id]) => id)).size, part.links.length);
    for (const [id, reason] of part.links) {
      assert.ok(mowerPart(id) && id !== part.id && reason.trim(), part.id + " -> " + id);
      reached.add(mowerPart(id));
    }
  }
  assert.equal(reached.size, mowerParts.length);
});

test("each depth topic belongs to a specific mower question and uses its published sources", () => {
  const children = knowledge.filter(t => t.mowerPartId);
  for (const [id, part] of [["charging", "coverage"], ["feedback", "app"], ["assignment", "fleet"]]) {
    assert.equal(children.find(t => t.id === id)?.mowerPartId, part, id);
  }
  for (const child of children) {
    const parent = mowerPart(child.mowerPartId);
    assert.ok(parent && child.preview && child.question && child.sources.length);
    assert.ok(child.sources.every(id => parent.sources.includes(id)));
  }
});

test("the guide reuses catalog records and supports links in both directions", () => {
  const catalog = new Map(sources.map(source => [source.id, source]));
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
      assert.ok(connections(catalog.get(id), sources).some(link => link.id === source.id));
    }
  }
});

test("shared references and direct member links appear once per relevant branch", () => {
  const dock = sources.find(source => source.id === "charging-dock");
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
  for (const suffix of ["?part=unknown", "?part=fleet&next=//example.org", "/../overview", "?part=fleet#anchor", "?part=fleet%0a"]) {
    assert.equal(safeReturnPath(mowerPath + suffix), "/");
  }
});

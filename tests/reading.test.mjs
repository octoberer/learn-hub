import test from "node:test";
import assert from "node:assert/strict";
import { sources } from "../content/library.js";
import { connections, furtherReading, readingLimit } from "../lib/library.js";
import { normalizeRelations } from "../lib/upload.js";

const ids = items => items.map(item => item.id);

test("recommend at most three explained links in editorial order, preserving all remaining links", () => {
  const source = sources.find(item => item.id === "routes");
  const { featured, more } = furtherReading(connections(source, sources));
  assert.deepEqual(ids(featured), ["windows", "assignment", "rmf"]);
  assert.equal(featured[0].label, "作业时间窗");
  assert.equal(featured[0].publisher, "Google OR-Tools");
  assert.ok(more.some(link => link.incoming && link.id === "course"));
  for (const item of sources) {
    const links = connections(item, sources);
    const { featured, more } = furtherReading(links);
    assert.ok(featured.length <= 3);
    assert.deepEqual(ids(featured), item.related.slice(0, readingLimit).map(([id]) => id));
    assert.deepEqual(ids([...featured, ...more]).sort(), ids(links).sort());
  }
});

test("no automatic suggestions from shared topics, indirect links, or mentions on another page", () => {
  const a = { id: "a", topics: ["web"], related: [] };
  const b = { id: "b", topics: ["web"], related: [["c", "b to c"]] };
  const c = { id: "c", related: [] };
  const data = [a, b, c];
  assert.deepEqual(furtherReading(connections(a, data)), { featured: [], more: [] });
  a.related = [["b", "a to b"]];
  assert.deepEqual(ids(connections(a, data)), ["b"]);
  const { featured, more } = furtherReading(connections(b, data));
  assert.deepEqual(ids(featured), ["c"]);
  assert.deepEqual(ids(more), ["a"]);
  assert.equal(more[0].incoming, true);
  b.related.push(["a", "b to a"]);
  assert.equal(connections(b, data)[1].reason, "b to a");
  assert.equal(connections(a, data)[0].reason, "a to b");
  assert.deepEqual(connections(a, [a, c]), []);
});

test("old uploads and unannotated links are preserved without displacing explained reading", () => {
  const rows = sources.slice(0, 9).map(s => [s.id, "旧格式"]);
  rows[0] = ["routes", "  "];
  const normalized = normalizeRelations(rows, sources, "self");
  assert.equal(normalized[0][2], "补充阅读");
  assert.throws(() => normalizeRelations(rows, sources, "routes"));
  assert.throws(() => normalizeRelations([...rows, rows[1]], sources));
  assert.throws(() => normalizeRelations([["routes", "", "伪造分类"]], sources));
  const root = { id: "self", related: normalized };
  const { featured, more } = furtherReading(connections(root, [...sources, root]));
  assert.deepEqual(ids(featured), ids(sources.slice(1, 4)));
  assert.deepEqual(ids(more), ["routes", ...ids(sources.slice(4, 9))]);
});

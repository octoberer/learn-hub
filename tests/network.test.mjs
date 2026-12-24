import test from "node:test";
import assert from "node:assert/strict";
import { sources } from "../content/library.js";
import { connections, networkPath, relationTypes } from "../lib/library.js";
import { layoutGraph, neighborhood } from "../lib/network.js";
import { safeReturnPath } from "../lib/paths.js";
import { normalizeRelations } from "../lib/upload.js";

const source = id => sources.find(s => s.id === id);

test("show a cycle, a backlink and a shared second neighbor once, with no inferred shortcuts", () => {
  const a = { id: "a", related: [["b","a to b"]] };
  const b = { id: "b", related: [["a","b to a"], ["c",""], ["d",""]] };
  const c = { id: "c", related: [["a",""], ["d",""]] };
  const d = { id: "d", related: [["missing",""]] };
  const data = [a,b,c,d];
  const graph = neighborhood(data, a, false);
  assert.equal(graph.first.length, 2);
  assert.deepEqual(graph.pairs, [["b", "c"]]);
  assert.equal(graph.second.length, 1);
  assert.deepEqual(graph.second[0].parents, ["b","c"]);
  assert.equal(graph.edges.length, 5);
  assert.equal(connections(b, data)[0].reason, "b to a");
  assert.equal(connections(a, data)[0].reason, "a to b");
  assert.deepEqual(neighborhood([a,d], a, false).edges, []);
});

test("topic discovery shows the actual shared subjects separately from explicit links", () => {
  const graph = neighborhood(sources, source("routes"), true);
  assert.deepEqual(graph.first.map(n => n.topic), source("routes").topics);
  assert.equal(graph.first[0].dimension, "engineering");
  assert.ok(graph.first.some(n => n.dimension === "foundations"));
  assert.equal(graph.second.filter(n => n.id === "assignment").length, 1);
  assert.equal(graph.second.find(n => n.id === "assignment").parents.length, 2);
  assert.ok(graph.edges.every(pair => pair.some(id => id.startsWith("@"))));
  assert.ok(!graph.second.some(n => n.id === "course"));
  assert.ok(neighborhood(sources, source("routes"), false).first.some(n => n.id === "course"));
});

test("the network routes, link types, and responsive layouts cover every source", () => {
  for (const center of sources) {
    assert.ok(center.label);
    assert.equal(safeReturnPath(networkPath(center.id)), networkPath(center.id));
    assert.ok(center.related.every(([, , type]) => relationTypes.includes(type)));
    for (const byTopic of [true, false]) {
      for (const compact of [true, false]) {
        const graph = neighborhood(sources, center, byTopic, 0, 0, compact ? 3 : 12);
        const { nodes, paths } = layoutGraph(graph, compact);
        assert.equal(new Set(nodes.map(n => n.id)).size, nodes.length);
        assert.equal(new Set(nodes.map(n => n.x + "," + n.y)).size, nodes.length);
        assert.ok(paths.every(p => !/NaN|undefined|Infinity/.test(p.d)));
        assert.equal(paths.length, graph.edges.length);
      }
    }
  }
  assert.equal(safeReturnPath("/network/../upload"), "/");
});

test("older links can be edited, with more than three relations and no self or duplicate links", () => {
  const rows = sources.slice(0, 9).map(s => [s.id, "旧格式"]);
  const normalized = normalizeRelations(rows, sources, "self");
  assert.equal(normalized.length, 9);
  assert.equal(normalized[0][2], "补充阅读");
  assert.throws(() => normalizeRelations(rows, sources, "routes"));
  assert.throws(() => normalizeRelations([...rows, rows[1]], sources));
  assert.throws(() => normalizeRelations([["routes", "", "伪造分类"]], sources));
  const root = { id: "self", related: normalized };
  const all = [...sources, root];
  const one = neighborhood(all, root, false);
  const two = neighborhood(all, root, false, 1);
  assert.equal(one.first.length, 6);
  assert.equal(two.first.length, 3);
  assert.equal(new Set([...one.first, ...two.first].map(n => n.id)).size, 9);
  assert.ok(!two.second.some(n => one.first.some(m => m.id === n.id)));
});

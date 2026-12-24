import { topicById } from "../content/topics.js";
import { connections } from "./library.js";

// A topic is a separate vertex, never an inferred source-to-source reference.
export function neighborhood(sources, center, byTopic, page = 0, outerPage = 0, pageSize = 12) {
  const byId = new Map(sources.map(s => [s.id, s]));
  const direct = byTopic
    ? center.topics.map(topicById).filter(Boolean).map(t => ({ id: "@" + t.id, topic: t.id, label: t.name, dimension: t.dimension }))
    : connections(center, sources).map(r => ({ ...byId.get(r.id), type: r.type }));
  const first = direct.slice(page * 6, page * 6 + 6);
  const directIds = new Set(direct.map(n => n.id));
  const outer = new Map();
  const pairs = [];
  for (const node of first) {
    const neighbors = node.topic ? sources.filter(s => s.topics.includes(node.topic)) : connections(node, sources);
    for (const { id } of neighbors) {
      if (id === center.id) continue;
      if (directIds.has(id)) {
        if (node.id < id && first.some(n => n.id === id)) pairs.push([node.id, id]);
        continue;
      }
      if (!outer.has(id)) outer.set(id, { ...byId.get(id), parents: [] });
      outer.get(id).parents.push(node.id);
    }
  }
  const second = Array.from(outer.values()).slice(outerPage * pageSize, (outerPage + 1) * pageSize);
  const edges = [
    ...first.map(n => [center.id, n.id]), ...pairs,
    ...second.flatMap(n => n.parents.map(p => [p, n.id])),
  ];
  return { center, first, second, edges, pairs, total: direct.length, extended: outer.size };
}

// Try at most 32 partitions, keeping connected branches together where possible.
function splitBranches({ first, second, pairs }) {
  if (first.length < 2) return [first, []];
  let best, score = Infinity;
  for (let mask = 1; mask < 2 ** first.length - 1; mask += 2) {
    const left = new Set(first.filter((_, i) => mask & (1 << i)).map(n => n.id));
    if (left.size > 3 || first.length - left.size > 3) continue;
    const cut = pairs.filter(([a,b]) => left.has(a) !== left.has(b)).length;
    const shared = second.filter(n => n.parents.some(p => left.has(p)) && n.parents.some(p => !left.has(p))).length;
    const count = second.filter(n => left.has(n.parents[0])).length;
    const balance = Math.abs(2 * count - second.length) + 2 * Math.abs(2 * left.size - first.length);
    const cost = (cut + shared) * 5 + balance;
    if (cost < score) {
      best = [first.filter(n => left.has(n.id)), first.filter(n => !left.has(n.id))];
      score = cost;
    }
  }
  return best;
}

export function layoutGraph(graph, compact) {
  const wings = splitBranches(graph);
  const positions = new Map();
  const nodes = [];
  let maxRows = 0;
  function add(node, column, row, count, depth) {
    const cross = 50 + (row - (count - 1) / 2) * (84 / count);
    const pos = { ...node, depth, x: compact ? cross : column, y: compact ? column : cross, count };
    nodes.push(pos);
    positions.set(node.id, pos);
    maxRows = Math.max(count, maxRows);
  }

  // Place a shared resource only once, balancing topics with overlapping members.
  const groups = wings.map(() => []);
  for (const leaf of [...graph.second].sort((a,b) => a.parents.length - b.parents.length)) {
    const candidates = wings.map(wing => wing.some(p => leaf.parents.includes(p.id)));
    const side = !candidates[0] || (candidates[1] && groups[0].length > groups[1].length) ? 1 : 0;
    groups[side].push(leaf);
  }
  const single = graph.first.length === 1;
  add(graph.center, single ? 16 : 50, 0, 1, 0);
  for (const [i, wing] of wings.entries()) {
    const side = i ? 1 : -1;
    const rank = n => wing.findIndex(p => n.parents.includes(p.id));
    const leaves = groups[i].sort((a,b) => rank(a) - rank(b));
    wing.forEach((n, j) => add(n, single ? 50 : 50 + side * (leaves.length ? 21 : 31), j, wing.length, 1));
    leaves.forEach((n, j) => add(n, single ? 84 : 50 + side * 41, j, leaves.length, 2));
  }

  function curve(a, b) {
    const [x, y, u, v] = compact ? [a.y, a.x, b.y, b.x] : [a.x, a.y, b.x, b.y];
    const point = (p,q) => (compact ? [q,p] : [p,q]).join(" ");
    const start = "M" + point(x, y);
    const end = point(u, v);
    if (x === u) {
      // Keep lines between siblings out of the boxes of any siblings in between.
      const lane = x + Math.sign(50 - x) * 10.5;
      const radius = Math.sign(v-y) * 5;
      return start + " Q" + point(lane,y) + " " + point(lane,y+radius)
        + " L" + point(lane,v-radius) + " Q" + point(lane,v) + " " + end;
    }
    if ((x - 50) * (u - 50) < 0) {
      // Follow the clear margins instead of crossing the central resource.
      const dir = Math.sign(u-x);
      const l = x + dir*10, r = u - dir*10;
      const border = y + v > 100 ? 96 : 4;
      const inset = border === 4 ? 3 : -3;
      return start + " Q" + point(l,y) + " " + point(l,y-inset)
        + " L" + point(l,border+inset) + " Q" + point(l,border) + " " + point(l+dir*2,border)
        + " L" + point(r-dir*2,border) + " Q" + point(r,border) + " " + point(r,border+inset)
        + " L" + point(r,v-inset) + " Q" + point(r,v) + " " + end;
    }
    const mid = (x+u)/2;
    return start + " C" + point(mid,y) + " " + point(mid,v) + " " + end;
  }
  const paths = graph.edges.map(([a,b]) => ({ a, b, d: curve(positions.get(a), positions.get(b)) }));
  return { nodes, paths, height: compact ? 435 : Math.max(336, maxRows * 84) };
}

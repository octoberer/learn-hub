import test from "node:test";
import assert from "node:assert/strict";
import { dimensions, sections, topicById, topicsOf } from "../content/topics.js";
import { sources, topics } from "../content/library.js";
import { connections, filterSources, latestArticles, readingLimit, relationTypes, sourcePath, topicPath } from "../lib/library.js";
import { safeReturnPath, legacyPath } from "../lib/paths.js";
import { recordKey, previousKey, readRecords, previousNotes, exportText } from "../lib/records.js";

test("every reference has a unique id, an HTTPS original and an editorial entry point", () => {
  assert.equal(new Set(sources.map(s => s.id)).size, sources.length);
  assert.equal(new Set(sources.map(s => s.url.split("#")[0])).size, sources.length);
  assert.equal(new Set(topics.map(t => t.id)).size, topics.length);
  for (const source of sources) {
    const url = new URL(source.url);
    assert.equal(url.protocol, "https:");
    assert.ok(url.pathname.length > 1);
    assert.equal(new Date(source.checked).toISOString().slice(0, 10), source.checked);
    assert.match(source.id, /^[a-z][a-z0-9-]+$/);
    assert.equal(new Set(source.topics).size, source.topics.length);
    assert.ok(source.direction === "" || topicById(source.topics[0]).directions.includes(source.direction), source.id);
    assert.ok(source.topics.length && source.topics.every(id => topics.some(t => t.id === id)));
    for (const key of ["label", "question", "title", "publisher", "language", "kind", "section", "context", "scope"]) {
      assert.ok(source[key].trim(), source.id + " / " + key);
    }
    assert.ok(Array.isArray(source.related), source.id);
    assert.equal(new Set(source.related.map(([id]) => id)).size, source.related.length, source.id);
    for (const [id, why, type] of source.related) {
      assert.ok(relationTypes.includes(type), source.id);
      assert.notEqual(id, source.id);
      assert.ok(why.trim() && sources.some(s => s.id === id), source.id + " / " + id);
    }
  }
});

test("latest articles are ordered by original date, independent of checks and team uploads", () => {
  const sample = [
    { id: "earlier", published: "2026-08-21", checked: "2026-12-24" },
    { id: "team", uploaded: "2026-12-24", published: "2026-12-23" },
    { id: "undated", checked: "2026-12-24" },
    { id: "later", published: "2026-10-05", checked: "2026-12-10" },
  ];
  assert.deepEqual(latestArticles(sample).map(s => s.id), ["later", "earlier"]);
  assert.equal(sample[0].id, "earlier");
  assert.equal(safeReturnPath("/recent"), "/recent");
});

test("dated articles support product and month filters and up to three optional recommendations", () => {
  const dated = latestArticles(sources);
  assert.ok(dated.length >= 30);
  for (const item of dated) {
    assert.equal(new Date(item.published).toISOString().slice(0, 10), item.published);
    assert.ok(item.published <= item.checked, item.id);
    assert.ok(item.related.length <= readingLimit, item.id);
    const hits = filterSources(dated, topics, { query: item.published.slice(0, 7), product: item.products[0] });
    assert.ok(hits.includes(item));
  }
  for (const product of ["fleet", "rtk", "laser"]) {
    assert.ok(filterSources(dated, topics, { product, language: "中文" }).length);
  }
});

test("four dimensions cover every topic and preserve previous subject URLs and Chinese references", () => {
  assert.deepEqual(dimensions.map(d => d.id), ["business", "engineering", "foundations", "exploration"]);
  assert.equal(new Set(sections.map(t => t.id)).size, sections.length);
  assert.deepEqual(dimensions.flatMap(d => topicsOf(d.id)), topics);
  for (const t of topics) {
    assert.ok(t.directions.length && t.directions.every(Boolean));
    assert.equal(new Set(t.directions).size, t.directions.length);
  }
  for (const id of ["industry", "computing", "iot", "embedded", "geometry", "perception", "robotics", "vision",
    "architecture", "scheduling", "distributed", "simulation", "algebra", "statistics", "graphs", "operations",
    "control", "systems", "coding", "interaction"]) {
    assert.ok(topicById(id));
    assert.ok(filterSources(sources, topics, { topic: id, language: "中文" }).length, id);
  }
});

test("every subject has material and the new Chinese entry points connect to other readings", () => {
  const entries = new Set([
    "mechanical", "discrete", "calculus", "numerical", "organization", "os", "databases", "languages",
    "agents", "ai-dev", "embodied", "swarm", "edge-ai", "sensors", "robotics", "operations",
  ]);
  for (const { id } of topics) {
    const items = filterSources(sources, topics, { topic: id });
    assert.ok(items.length, id);
    if (!entries.delete(id)) continue;
    const primary = items.filter(s => s.topics[0] === id && s.language === "中文");
    assert.ok(primary.length, id);
    for (const item of primary) {
      const links = connections(item, sources);
      for (const link of links) {
        const other = sources.find(s => s.id === link.id);
        assert.ok(connections(other, sources).some(back => back.id === item.id));
      }
    }
  }
  assert.equal(entries.size, 0);
});

test("primary topics reflect the original subject while application contexts stay searchable", () => {
  assert.equal(topicById("solutions").name, "产品形态与能力");
  assert.equal(topicById("computing").name, "计算机科学导论");
  for (const [id, main, direction, also] of [
    ["ordering", "iot", "设备孪生", "backend"],
    ["wheel-speeds", "robotics", "运动学", "mechanical"],
    ["odometry", "robotics", "定位", "perception"],
    ["wasm", "web", "Web 基础", "open-exploration"],
    ["scroll-sync", "web", "浏览器原理", "interaction"],
    ["group-scheduling", "devops", "容器与编排", "scheduling"],
    ["work-width", "perception", "路径规划", "fieldwork"],
    ["swath-order", "perception", "路径规划", "fieldwork"],
    ["charging-dock", "robot-software", "任务执行", "fieldwork"],
    ["mower-blocks", "hardware", "", "mechanical"],
    ["agent-evaluation", "agents", "", "testing"],
  ]) {
    const item = sources.find(s => s.id === id);
    assert.equal(item.topics[0], main, id);
    assert.equal(item.direction, direction, id);
    assert.ok(filterSources(sources, topics, {topic: also}).includes(item), id);
  }
});

test("cross-listed material counts once per dimension, with direction specific to the primary topic", () => {
  for (const { id, name } of dimensions) {
    const items = filterSources(sources, topics, { dimension: id });
    assert.deepEqual(items, sources.filter(s => s.topics.some(t => topicById(t).dimension === id)));
    assert.deepEqual(items, filterSources(sources, topics, { query: name }));
    assert.ok(items.some(s => s.language === "中文"));
  }
  const sample = [{ ...sources[0], topics: ["android", "web", "agents"], direction: "数据存储", tags: ["Room"] }];
  assert.deepEqual(filterSources(sample, topics, { topic: "android", direction: "数据存储" }), sample);
  assert.deepEqual(filterSources(sample, topics, { topic: "web", direction: "数据存储" }), []);
  assert.deepEqual(filterSources(sample, topics, { dimension: "exploration", query: "数据存储 room" }), sample);
  assert.deepEqual(filterSources(sample, topics, { dimension: "business" }), []);
});

test("simulation keeps its engineering directions and cross-lists frontier work in exploration", () => {
  const engineering = topicById("simulation");
  const frontier = topicById("world-models");
  assert.equal(engineering.dimension, "engineering");
  assert.deepEqual(engineering.directions, ["机器人仿真", "物理仿真", "虚拟场景", "合成数据", "虚实迁移", "数字孪生"]);
  assert.equal(frontier.dimension, "exploration");
  assert.equal(engineering.relatedTopic, frontier.id);
  assert.equal(frontier.relatedTopic, engineering.id);
  const general = filterSources(sources, topics, { dimension: "engineering", topic: engineering.id });
  const advanced = filterSources(sources, topics, { dimension: "exploration", topic: frontier.id });
  assert.ok(general.some(s => s.id === "simulator"));
  assert.ok(!advanced.some(s => s.id === "simulator"));
  for (const id of ["scenario-replay", "simulation-choice"]) {
    const item = general.find(s => s.id === id);
    assert.equal(item.topics[0], engineering.id);
    assert.ok(advanced.includes(item));
  }
});

test("all references can be found using their own metadata", () => {
  for (const item of sources) {
    for (const query of [item.question, item.publisher, item.title, ...item.tags]) {
      const hits = filterSources(sources, topics, { query, topic: item.topics[0], kind: item.kind,
        language: item.language, publisher: item.publisher });
      assert.ok(hits.includes(item), query);
    }
  }
  assert.deepEqual(filterSources(sources, topics, { query: "  oTa  升级 " }).map(s => s.id), ["updates", "update-bundle", "firmware-rollback"]);
  assert.deepEqual(filterSources(sources, topics, { topic: "laser", query: "OTA" }), []);
  assert.equal(filterSources(sources, topics, { query: "   " }).length, sources.length);
});

test("sign-in can return to every topic and article, without accepting arbitrary redirects", () => {
  for (const path of ["/", "/saved", ...sections.map(t => topicPath(t.id)), ...sources.map(s => sourcePath(s.id))]) {
    assert.equal(safeReturnPath(path), path);
  }
  for (const invalid of [null, "https://site.example", "//site.example", "/sources/../escape", "/sources/%2F", "/fleet?test", "/auth/feishu", "/saved\n"]) {
    assert.equal(safeReturnPath(invalid), "/");
  }
  assert.equal(legacyPath("#log"), "/saved");
  assert.equal(legacyPath("#quest/trace"), "/");
  assert.equal(legacyPath("#note"), null);
});

test("previous text survives without importing scores or mixing account storage", () => {
  assert.notEqual(recordKey("one"), recordKey("two"));
  assert.equal(previousKey("one"), "systems-archipelago.v1.feishu.one");
  assert.notEqual(previousKey("one"), recordKey("one"));
  const entries = previousNotes(JSON.stringify({
    goal: "看看地图", fleet: { ground: { note: "我的笔记" }, events: { doneAt: "2025-01-01" } },
    notes: { trace: { evidence: "阅读记录" }, blank: { evidence: " " } }, learning: { a: true },
  }));
  assert.deepEqual(entries.map(x => x.text), ["看看地图", "我的笔记", "阅读记录"]);
  assert.deepEqual(previousNotes(null), []);
  assert.throws(() => readRecords("{broken"));
  assert.throws(() => readRecords("[]"));
  const records = readRecords(JSON.stringify({
    routes: { saved: true }, windows: { saved: false, note: "时间", opened: 53 },
    assignment: { opened: 34 }, another: { note: 42, saved: 1 },
  }));
  assert.equal(records.another.saved, false);
  assert.equal(records.another.note, "");
  assert.equal(records.windows.opened, 53);
  const md = exportText(sources, records, entries);
  assert.ok(md.includes("我的笔记") && md.includes("时间") && md.includes(sources[0].url));
  assert.ok(!md.includes(sources.find(s => s.id === "assignment").url));
});

test("product filters and subjects are orthogonal and old product links still work", () => {
  for (const id of ["fleet", "rtk", "laser"]) {
    assert.equal(safeReturnPath("/" + id), "/" + id);
    for (const topic of topics) {
      const actual = filterSources(sources, topics, { topic: topic.id, product: id });
      assert.deepEqual(actual, sources.filter(s => s.topics.includes(topic.id) && s.products.includes(id)));
    }
  }
  assert.equal(safeReturnPath("/upload"), "/upload");
});

import test from "node:test";
import assert from "node:assert/strict";
import { sources, topics } from "../content/library.js";
import { filterSources, sourcePath, topicPath } from "../lib/library.js";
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
    assert.ok(source.topics.length && source.topics.every(id => topics.some(t => t.id === id)));
    for (const key of ["question", "title", "publisher", "language", "kind", "section", "context", "scope"]) {
      assert.ok(source[key].trim(), source.id + " / " + key);
    }
    assert.ok(source.related.length);
    for (const [id, why] of source.related) {
      assert.notEqual(id, source.id);
      assert.ok(why.trim() && sources.some(s => s.id === id), source.id + " / " + id);
    }
  }
});

test("each topic includes a Chinese source and all references can be found using their own metadata", () => {
  for (const { id } of topics) {
    assert.ok(filterSources(sources, topics, { topic: id, language: "中文" }).length);
  }
  for (const item of sources) {
    for (const query of [item.question, item.publisher, item.title, ...item.tags]) {
      const hits = filterSources(sources, topics, { query, topic: item.topics[0], kind: item.kind,
        language: item.language, publisher: item.publisher });
      assert.ok(hits.includes(item), query);
    }
  }
  assert.deepEqual(filterSources(sources, topics, { query: "  oTa  升级 " }).map(s => s.id), ["updates"]);
  assert.deepEqual(filterSources(sources, topics, { topic: "laser", query: "OTA" }), []);
  assert.equal(filterSources(sources, topics, { query: "   " }).length, sources.length);
});

test("sign-in can return to every topic and article, without accepting arbitrary redirects", () => {
  for (const path of ["/", "/saved", ...topics.map(t => topicPath(t.id)), ...sources.map(s => sourcePath(s.id))]) {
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
  assert.equal(topics.length, 20);
  for (const id of ["fleet", "rtk", "laser"]) {
    assert.equal(safeReturnPath("/" + id), "/" + id);
    for (const topic of topics) {
      const actual = filterSources(sources, topics, { topic: topic.id, product: id });
      assert.deepEqual(actual, sources.filter(s => s.topics.includes(topic.id) && s.products.includes(id)));
    }
  }
  assert.equal(safeReturnPath("/upload"), "/upload");
});

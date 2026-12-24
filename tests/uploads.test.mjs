import test from "node:test";
import assert from "node:assert/strict";
import { sources } from "../content/library.js";
import { normalizeUpload, verifyHeader, validatePublication, fileInfo, maxBytes } from "../lib/upload.js";
import { connections } from "../lib/library.js";

const base = { title: "地图资料", url: "https://example.org/one", language: "中文", topics: ["geometry"],
  products: ["fleet"], related: [["routes", "补充转场距离的背景"]] };

test("accept only catalog ids, distinct relations and safe original links", () => {
  for (const url of ["javascript:alert(1)", "http://example.org", "https://u:p@example.org", "/upload", "data:,x"]) {
    assert.throws(() => normalizeUpload({ ...base, url }, sources));
  }
  for (const invalid of [{ topics: [] }, { topics: ["fleet"] }, { products: ["computing"] }, { product: "x", topics: ["x"] },
    { related: [["unknown"]] }, { related: [...base.related, ...base.related] }, { title: "  " }]) {
    assert.throws(() => normalizeUpload({ ...base, ...invalid }, sources));
  }
  const item = normalizeUpload({ ...base, owner: "other", mine: true, checked: "today" }, sources);
  assert.equal(item.question, base.title);
  assert.ok(!item.owner && !item.mine && !item.checked);
  assert.throws(() => validatePublication({ ...item, url: sources[0].url }, sources));
});

test("one primary topic drives classification, with optional direction, products, tags and cross-listing", () => {
  const item = normalizeUpload({
    ...base, dimension: "engineering", topics: ["android", "agents", "databases", "fieldwork", "backend"],
    direction: "数据存储", tags: [" Room ", "room", "Kotlin"], products: [],
  }, sources);
  assert.deepEqual(item.topics, ["android", "agents", "databases", "fieldwork", "backend"]);
  assert.deepEqual(item.tags, ["Room", "Kotlin"]);
  assert.deepEqual(item.products, []);
  assert.equal(item.direction, "数据存储");
  const old = normalizeUpload({ ...base, topics: ["geometry", "graphs"] }, sources);
  assert.deepEqual(old.topics, ["geometry", "graphs"]);
  assert.equal(old.direction, "");
  assert.deepEqual(old.tags, []);
  for (const invalid of [{ topics: ["engineering"] }, { topics: ["geometry", "geometry"] },
    { topics: ["geometry", "unknown"] }, { dimension: "foundations" }, { direction: "并发与异步" },
    { tags: ["x".repeat(33)] }, { tags: "Java" }, { tags: [""] }, { tags: Array(9).fill("x") }]) {
    assert.throws(() => normalizeUpload({ ...base, ...invalid }, sources));
  }
});

test("old simulation uploads retain their IDs, new uploads can link either way across dimensions", () => {
  const old = normalizeUpload({ ...base, topics: ["simulation"], direction: "数字孪生" }, sources);
  assert.deepEqual(old.topics, ["simulation"]);
  assert.equal(old.direction, "数字孪生");
  for (const [dimension, topics, direction] of [
    ["engineering", ["simulation", "world-models"], "合成数据"],
    ["exploration", ["world-models", "simulation"], "世界模型"],
  ]) {
    const item = normalizeUpload({ ...base, dimension, topics, direction }, sources);
    assert.deepEqual(item.topics, topics);
    assert.equal(item.direction, direction);
  }
});

test("user associations work in both directions, disappear on removal and do not duplicate curated links", () => {
  const item = { ...normalizeUpload(base, sources), id: "u-sample" };
  const all = [item, ...sources];
  const target = sources.find(s => s.id === "routes");
  assert.equal(connections(item, all)[0].id, target.id);
  assert.equal(connections(target, all).find(s => s.id === item.id).incoming, true);
  assert.ok(!connections(target, sources).some(s => s.id === item.id));
  for (const s of all) {
    const related = connections(s, all);
    assert.equal(new Set(related.map(r => r.id)).size, related.length);
  }
});

test("validate file limits, filenames and headers at upload", () => {
  for (const name of ["../a.pdf","file.html","run.js","a.pdf.exe","bad\n.pdf","无扩展名"]) assert.throws(() => fileInfo(name, 32));
  for (const size of [0, -1, 1.2, null, maxBytes + 1]) assert.throws(() => fileInfo("a.pdf", size));
  assert.equal(fileInfo("报告.PDF", maxBytes).ext, "pdf");
  assert.throws(() => fileInfo("\ud800.txt", 32));
  assert.equal(fileInfo("📖.txt", 32).name, "📖.txt");
  assert.throws(() => verifyHeader(Buffer.from("text"), "pdf"));
  assert.throws(() => verifyHeader(Buffer.from("a\x00b"), "txt"));
  verifyHeader(Buffer.from("%PDF-1.7"), "pdf");
  assert.throws(() => normalizeUpload({ ...base, file: { name: "a.txt", size: 42 } }, sources));
});

import test from "node:test";
import assert from "node:assert/strict";
import { atlasPath, findEntry, foundations, guides, labs, roles, sections, sources, topics } from "../lib/atlas.js";
import { safeReturnPath } from "../lib/paths.js";

test("每个内容入口有独立地址，飞书登录后可以回到原页", () => {
  for (const entry of [...topics, ...labs, ...sections]) {
    assert.equal(findEntry(entry.slug), entry);
    assert.equal(safeReturnPath(atlasPath(entry.slug)), atlasPath(entry.slug));
  }
  assert.equal(safeReturnPath("/atlas"), "/atlas");
  for (const path of ["/atlas/../log", "/atlas//host", "//host/atlas", "/atlas/a?to=//host"]) {
    assert.equal(safeReturnPath(path), "/");
  }
});

test("专题、推演与基础学科没有失效的站内引用", () => {
  const targets = [
    ...topics.map((topic) => topic.related),
    ...labs.flatMap((lab) => lab.related),
    ...[...foundations, ...roles].map((item) => item.target),
  ];
  for (const slug of targets) assert.ok(findEntry(slug), slug);
});

test("每份导读和专题资料都能在索引中找到，外链地址唯一", () => {
  const refs = [...topics.flatMap((topic) => topic.sources),
    ...guides.flatMap((group) => group.items.map((item) => item.source))];
  for (const id of refs) assert.ok(Object.hasOwn(sources, id), id);
  const urls = Object.values(sources).map((source) => new URL(source.url));
  for (const url of urls) assert.equal(url.protocol, "https:");
  assert.equal(new Set(urls.map((url) => url.href)).size, urls.length);
});

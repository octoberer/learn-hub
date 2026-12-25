import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import { blocks, importSolution, parseText, referencedImages, tabStart, tabEnd } from "../lib/solution-markdown.js";
import { solutionList, updateSolutions, validateLink, validateSolution, blankSolution, packageLimit } from "../lib/solutions.js";
import { safeReturnPath } from "../lib/paths.js";
import { knowledge, knowledgeBookmarks } from "../content/knowledge.js";
import { sources } from "../content/library.js";

test("Markdown splits chapters outside tab sets and fenced code, without generating text", () => {
  const doc = parseText(
    [
      "# 方案",
      "",
      "引言",
      "",
      "~~~",
      "## 保留此行",
      tabStart,
      "~~~",
      "",
      tabStart,
      "",
      "## A",
      "",
      "正文",
      "",
      "## B",
      "",
      "内容",
      "",
      tabEnd,
      "",
      "## 后续",
      "",
      "最后一节",
    ].join("\r\n"),
  );
  assert.equal(doc.title, "方案");
  assert.equal(doc.summary, "");
  assert.deepEqual(
    doc.parts.map((p) => p.name),
    ["", "后续"],
  );
  const tokens = blocks(doc.parts[0].body);
  assert.ok(tokens.some((t) => t.type === "code" && t.text.includes("## 保留此行")));
  assert.deepEqual(
    tokens.find((t) => t.type === "tabs").tabs.map((t) => t.name),
    ["A", "B"],
  );
  assert.throws(() => blocks(tabStart + "\n\n## A\n"), /结束标记/);
  assert.throws(() => blocks(tabEnd), /开始标记/);
  assert.throws(() => blocks(tabStart + "\n\n" + tabStart), /嵌套/);
  assert.deepEqual(parseText("## 不是章节\n正文", "文档.txt").parts, [{ name: "", body: "## 不是章节\n正文" }]);
  assert.deepEqual(blankSolution(), { title: "", summary: "", parts: [{ name: "", body: "" }], images: [] });
});

const archive = (files) =>
  new File(
    [zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])))],
    "test.zip",
  );

test("nested ZIP resolves Markdown-relative images, ignores metadata and attaches only references", async () => {
  const file = archive({
    "__MACOSX/._文档.md": "unused",
    "folder/文档.md": "![alt](./img/a%201.svg)\n\n![无](missing.png)\n\n![外](https://example.com/remote.png)",
    "folder/img/a 1.svg": "<svg/>",
    "folder/unused.png": "unused",
    "other/a 1.svg": "duplicate",
    "folder/LICENSE.txt": "text",
  });
  const { doc, missing } = await importSolution([file]);
  assert.equal(doc.images.length, 1);
  assert.equal(doc.images[0].path, "img/a 1.svg");
  assert.equal(await doc.images[0].file.text(), "<svg/>");
  assert.deepEqual(missing, ["missing.png", "外部图片"]);
  assert.deepEqual([...referencedImages(parseText("~~~\n![disabled](pic.png)\n~~~"))], []);
});

test("ambiguous, corrupt, oversized and non-UTF-8 inputs fail without creating a document", async () => {
  await assert.rejects(importSolution([archive({ "1.md": "x", "2.md": "y" })]), /每次导入/);
  await assert.rejects(importSolution([archive({ "../bad.md": "x" })]), /路径/);
  await assert.rejects(importSolution([new File(["x"], "wrong.zip")]), /ZIP/);
  await assert.rejects(importSolution([new File([new Uint8Array([255, 255])], "wrong.md")]), /UTF-8/);
  await assert.rejects(importSolution([new File(["  "], "empty.txt")]), /正文/);
  await assert.rejects(importSolution([{ size: packageLimit + 1 }]), /20 MB/);
});

test("version checks preserve the live edition and hide all draft fields from other accounts", () => {
  const author = { id: "author", name: "test" },
    reader = { id: "reader" };
  const meta = (version) => ({ version, updated: version, title: version, headings: version, images: [] });
  let rows = updateSolutions([], author, "doc", null, meta("1"), false);
  assert.deepEqual(solutionList(rows, reader), []);
  assert.throws(() => updateSolutions(rows, reader, "doc", "1", meta("2"), true), { status: 403 });
  rows = updateSolutions(rows, author, "doc", "1", meta("2"), true);
  rows = updateSolutions(rows, author, "doc", "2", meta("3"), false);
  assert.deepEqual(
    solutionList(rows, reader).map((i) => [i.slot, i.title, i.headings]),
    [["live", "2", "2"]],
  );
  assert.equal(solutionList(rows, author).length, 2);
  assert.equal(solutionList(rows, author).find((r) => r.slot === "draft").version, "3");
  assert.ok(!("version" in solutionList(rows, reader)[0]));
  assert.throws(() => updateSolutions(rows, author, "doc", "2", meta("4"), true), { status: 409 });
  rows = updateSolutions(rows, author, "doc", "3", meta("4"), true);
  assert.deepEqual(
    solutionList(rows, author).map((i) => i.title),
    ["4"],
  );
});

test("server-side validation rejects unsafe or incomplete image metadata and blank publications", () => {
  const doc = parseText("# 标题\n\n内容");
  const image = { path: "images/a.png", size: 8, chunks: ["a".repeat(64)] };
  assert.deepEqual(validateSolution({ ...doc, images: [image] }, true).images, [image]);
  for (const patch of [
    { path: "../p.png" },
    { path: "a.html" },
    { size: 0 },
    { size: packageLimit + 1 },
    { chunks: ["bad"] },
    { chunks: [] },
  ]) {
    assert.throws(() => validateSolution({ ...doc, images: [{ ...image, ...patch }] }, false));
  }
  assert.throws(() => validateSolution({ ...doc, title: "" }, true));
  assert.throws(() => validateSolution(blankSolution(), false));
});

test("knowledge collections use distinct bookmarks and existing sources, and sign-in returns only to canonical pages", () => {
  for (const topic of knowledge) for (const id of topic.sources) assert.ok(sources.some((s) => s.id === id));
  for (const topic of knowledgeBookmarks) assert.ok(!sources.some((s) => s.id === topic.id));
  for (const path of [
    "/guides",
    "/guides?tab=drafts",
    "/guides/new?import=1",
    "/guides/" + "a".repeat(32) + "/edit",
    "/saved?tab=knowledge",
    ...knowledgeBookmarks.map((t) => t.href),
  ])
    assert.equal(safeReturnPath(path), path);
  for (const path of ["/guides/new?import=1&next=/", "/guides/../admin", "/guides/knowledge//example.org"])
    assert.equal(safeReturnPath(path), "/");
});

test("external documents require a valid link and publication metadata", () => {
  const doc = { title: "分工", summary: "地块怎么分", url: "https://team.feishu.cn/docx/123?a=1#p", products: ["fleet"] };
  assert.deepEqual(validateLink(doc, true), doc);
  assert.equal(validateLink({ ...doc, title: "" }, false).title, "");
  for (const url of ["", "javascript:alert(1)", "/test", "https://user:pass@example.org/a", "http://example.org", "https://a b/"]) {
    assert.throws(() => validateLink({ ...doc, url }, false));
  }
  for (const patch of [{ parts: [] }, { images: [] }, { title: " " }, { summary: "" }, { products: ["unknown"] }]) {
    assert.throws(() => validateLink({ ...doc, ...patch }, true));
  }
  const user = { id: "author", name: "编辑" };
  const rows = updateSolutions([], user, "a", null, { kind: "link", ...doc }, false);
  assert.deepEqual(solutionList(rows, { id: "reader" }), []);
  assert.equal(solutionList(rows, user)[0].url, doc.url);
});

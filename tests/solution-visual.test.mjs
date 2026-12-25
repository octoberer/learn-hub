import test from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import { blocks, referencedImages, tabStart, tabEnd } from "../lib/solution-markdown.js";
import { visualContent, visualExtensions, visualMarkdown } from "../lib/solution-visual.js";

const schema = getSchema(visualExtensions);

function rewrite(body) {
  const doc = schema.nodeFromJSON(visualContent(body));
  doc.check();
  return visualMarkdown(doc.toJSON());
}

test("rich text keeps tab boundaries, local picture paths, headings and tables through edits", () => {
  const body = [
    "开篇",
    tabStart,
    "## 区域",
    "![分区](<images/a (1).png>)",
    "**派工**",
    "### 状态",
    "[查看地图](#地图)",
    "## 时间",
    "|区域|分钟|\n|---|---|\n|A|25|",
    tabEnd,
    "收尾",
  ].join("\n\n");
  const twice = rewrite(rewrite(body));
  const tokens = blocks(twice);
  assert.equal(tokens[0].text, "开篇");
  assert.equal(tokens.at(-1).text, "收尾");
  const tabs = tokens.find((t) => t.type === "tabs").tabs;
  assert.deepEqual(
    tabs.map((t) => t.name),
    ["区域", "时间"],
  );
  assert.ok(tabs[0].tokens.some((t) => t.type === "heading" && t.text === "状态"));
  assert.ok(tabs[0].tokens.some((t) => t.tokens?.[0]?.href === "#地图"));
  assert.equal(tabs[1].tokens.find((t) => t.type === "table").rows[0][1].text, "25");
  assert.deepEqual([...referencedImages({ parts: [{ body: twice }] })], ["images/a (1).png"]);
});

test("source editing preserves unsupported or incomplete syntax while code stays literal", () => {
  for (const body of ["- [ ] 复核", "<aside>注意</aside>", "正文 <b>保留</b>", tabStart + "\n\n## 计划"]) {
    assert.throws(() => visualContent(body));
  }
  const body = "~~~\n" + tabStart + "\n## 保留\n" + tabEnd + "\n~~~";
  assert.equal(blocks(rewrite(body))[0].type, "code");
  assert.equal(rewrite(""), "");
});

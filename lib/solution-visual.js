import { Node } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { MarkdownManager } from "@tiptap/markdown";
import { walkTokens } from "marked";
import { blocks, imagePath, tabStart, tabEnd } from "./solution-markdown.js";

// Keep paths in the editable document. Only the local attachment map may supply a URL.
const LocalImage = Image.extend({
  parseHTML() {
    return [];
  },
  renderMarkdown(node) {
    const { src, alt, title } = node.attrs;
    const path = src.replace(/[\s()<>]/g, encodePathCharacter);
    const text = (alt || "").replace(/[\[\]\\]/g, "\\$&");
    return "![" + text + "](" + path + (title ? " " + JSON.stringify(title) : "") + ")";
  },
  renderHTML({ node }) {
    return ["img", { "data-attachment": imagePath(node.attrs.src), alt: node.attrs.alt || "配图" }];
  },
}).configure({ inline: true });

function encodePathCharacter(c) {
  return c === "(" ? "%28" : c === ")" ? "%29" : encodeURIComponent(c);
}

const Panel = Node.create({
  name: "solutionPanel",
  content: "block+",
  isolating: true,
  addAttributes: () => ({ name: { default: "" } }),
  renderHTML: () => ["div", { class: "write-panel" }, 0],
  addNodeView() {
    return () => {
      const dom = document.createElement("div");
      dom.className = "write-panel";
      return { dom, contentDOM: dom, ignoreMutation: (m) => m.type === "attributes" && m.target === dom };
    };
  },
  renderMarkdown: (node, h) => "## " + node.attrs.name + "\n\n" + h.renderChildren(node.content, "\n\n"),
});

const Panels = Node.create({
  name: "solutionTabs",
  group: "block",
  content: "solutionPanel+",
  isolating: true,
  renderHTML: () => ["div", { class: "write-tabs" }, 0],
  renderMarkdown: (node, h) => tabStart + "\n\n" + h.renderChildren(node.content, "\n\n") + "\n\n" + tabEnd,
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement("div");
      dom.className = "write-tabs";
      const bar = document.createElement("div");
      bar.className = "write-strip";
      bar.contentEditable = "false";
      bar.setAttribute("role", "group");
      bar.setAttribute("aria-label", "编辑内容页签");
      const contentDOM = document.createElement("div");
      dom.append(bar, contentDOM);
      let active = 0;
      // Tab selection is a view concern. Switching must not change or dirty the draft.
      function show(index) {
        active = Math.min(index, node.childCount - 1);
        Array.from(contentDOM.children).forEach((panel, i) => {
          if (panel.hidden !== (i !== active)) panel.hidden = i !== active;
          bar.children[i]?.setAttribute("aria-pressed", String(i === active));
        });
      }
      function labels() {
        bar.replaceChildren();
        node.forEach((panel, _, i) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = panel.attrs.name;
          button.onmousedown = (e) => e.preventDefault();
          button.onclick = () => {
            show(i);
            let pos = getPos() + 3;
            for (let j = 0; j < i; j++) pos += node.child(j).nodeSize;
            editor.chain().focus().setTextSelection(pos).run();
          };
          bar.append(button);
        });
      }
      function sync() {
        const from = editor.state.selection.from - getPos() - 1;
        if (from >= 0 && from < node.content.size) active = node.content.findIndex(from).index;
        show(active);
      }
      labels();
      queueMicrotask(sync);
      editor.on("selectionUpdate", sync);
      return {
        dom,
        contentDOM,
        stopEvent: (event) => bar.contains(event.target),
        ignoreMutation: (m) => bar.contains(m.target) || (m.type === "attributes" && m.attributeName === "hidden"),
        update(next) {
          if (next.type !== node.type) return false;
          let changed = next.childCount !== node.childCount;
          next.forEach((p, _, i) => {
            if (!changed && p.attrs.name !== node.child(i).attrs.name) changed = true;
          });
          node = next;
          if (changed) {
            labels();
            queueMicrotask(sync);
          }
          return true;
        },
        destroy: () => editor.off("selectionUpdate", sync),
      };
    };
  },
});

export const visualExtensions = [
  StarterKit.configure({
    link: { openOnClick: false, autolink: false, linkOnPaste: false },
    underline: false,
    trailingNode: false,
  }),
  TableKit.configure({ table: { renderWrapper: true } }),
  LocalImage,
  Panels,
  Panel,
];
const markdown = new MarkdownManager({ extensions: visualExtensions });

function ordinary(tokens) {
  if (!tokens.length) return [];
  // Never pass imported HTML to a DOM parser. Preserve unsupported syntax in source mode.
  walkTokens(tokens, (t) => {
    if (["html", "def"].includes(t.type) || t.task) throw new Error("本章含特殊标记，已保留 Markdown 原文。");
  });
  const raw = tokens
    .map((t) => t.raw)
    .join("")
    .trimEnd();
  if (!raw.trim()) return [];
  const content = markdown.parse(raw).content;
  function normalize(nodes) {
    return nodes.map((node) => {
      for (const mark of node.marks ?? []) {
        if (mark.type === "link") mark.attrs.href = mark.attrs.href.replace(/[\s()<>]/g, encodePathCharacter);
      }
      if (node.content) node.content = normalize(node.content);
      return node;
    });
  }
  return normalize(content).map((node) => (node.type === "image" ? { type: "paragraph", content: [node] } : node));
}

export function visualContent(body) {
  const content = [];
  let pending = [];
  for (const token of blocks(body)) {
    if (token.type !== "tabs") {
      pending.push(token);
      continue;
    }
    content.push(...ordinary(pending));
    pending = [];
    content.push({
      type: "solutionTabs",
      content: token.tabs.map((tab) => {
        const parts = ordinary(tab.tokens);
        return {
          type: "solutionPanel",
          attrs: { name: tab.name },
          content: parts.length ? parts : [{ type: "paragraph" }],
        };
      }),
    });
  }
  content.push(...ordinary(pending));
  if (!content.length || content.at(-1).type === "solutionTabs") content.push({ type: "paragraph" });
  return { type: "doc", content };
}

export function visualMarkdown(json) {
  return markdown.serialize(json);
}

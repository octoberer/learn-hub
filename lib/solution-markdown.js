import { lexer, walkTokens } from "marked";
import { blankSolution, extension, isImage, packageLimit, textLimit } from "./solutions.js";

export const tabStart = "<!-- tabs:start -->";
export const tabEnd = "<!-- tabs:end -->";
const isMarker = (token, marker) => token.type === "html" && token.raw.trim() === marker;
export const basename = (path) => path.split("/").pop();
const isDoc = (path) => ["md", "markdown", "txt"].includes(extension(path));
const clean = (path) =>
  path
    .normalize("NFC")
    .replaceAll("\\", "/")
    .replace(/^(?:\.\/)+/, "");
export const decoded = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
export function imagePath(value) {
  const path = clean(decoded(value));
  return /^(?:\/|[a-z][\w+.-]*:)/i.test(path) ? "" : path;
}

// A level-two heading inside a tab set is not a chapter. Code fences stay literal.
export function blocks(body) {
  const result = [];
  let tabs = null;
  for (const t of lexer(body)) {
    if (isMarker(t, tabStart)) {
      if (tabs) throw new Error("页签不能嵌套。");
      tabs = [];
    } else if (isMarker(t, tabEnd)) {
      if (!tabs?.length) throw new Error("页签缺少开始标记或名称。");
      result.push({ type: "tabs", tabs });
      tabs = null;
    } else if (!tabs) {
      result.push(t);
    } else if (t.type === "heading" && t.depth === 2) {
      tabs.push({ name: t.text, tokens: [] });
    } else if (tabs.at(-1)?.tokens.length || t.type !== "space") {
      if (!tabs.length) throw new Error("请用二级标题为页签命名。");
      tabs.at(-1).tokens.push(t);
    }
  }
  if (tabs) throw new Error("缺少页签结束标记。");
  return result;
}

export function referencedImages(doc) {
  const paths = new Set();
  for (const part of doc.parts) {
    walkTokens(lexer(part.body), (token) => {
      if (token.type === "image") paths.add(imagePath(token.href));
    });
  }
  return paths;
}

export function parseText(raw, filename = "导入文档.md") {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.trim() || text.includes("\0")) throw new Error("请选择有正文的 UTF-8 文档。");
  if (new TextEncoder().encode(text).length > textLimit) throw new Error("正文不能超过 1 MB。");
  const doc = blankSolution();
  doc.title = basename(filename)
    .replace(/\.[^.]+$/, "")
    .slice(0, 200);
  if (extension(filename) === "txt") {
    doc.parts[0].body = text;
    return doc;
  }
  let active = false,
    first = true,
    body = "",
    name = "";
  doc.parts = [];
  function finish() {
    const content = body.replace(/^\n+|\n+$/g, "");
    if (content || name) doc.parts.push({ name, body: content });
    body = "";
  }
  for (const token of lexer(text)) {
    if (first && token.type === "heading" && token.depth === 1) {
      doc.title = token.text;
    } else if (!active && token.type === "heading" && token.depth === 2) {
      finish();
      name = token.text;
    } else {
      if (isMarker(token, tabStart)) active = true;
      if (isMarker(token, tabEnd)) active = false;
      body += token.raw;
    }
    if (token.type !== "space") first = false;
  }
  finish();
  if (!doc.parts.length) throw new Error("文档只有标题，请补充内容。");
  if (doc.parts.length > 200 || doc.title.length > 200 || doc.parts.some((p) => p.name.length > 200))
    throw new Error("最多支持 200 章，标题不得超过 200 字。");
  return doc;
}

function size(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > packageLimit)
    throw new Error("压缩前后，文档和配图总大小都不能超过 20 MB。");
}

async function extract(zip) {
  const { unzipSync } = await import("fflate");
  let total = 0,
    count = 0;
  const bytes = new Uint8Array(await zip.arrayBuffer());
  const sizes = new Map();
  const files = unzipSync(bytes, {
    filter(file) {
      if (++count > 512) throw new Error("压缩包包含过多文件。");
      const name = clean(file.name);
      if (name.startsWith("__MACOSX/") || basename(name).startsWith(".") || !(isDoc(name) || isImage(name)))
        return false;
      if (name.startsWith("/") || name.split("/").includes("..") || sizes.has(name))
        throw new Error("压缩包路径不合法或重复。");
      size(file.originalSize);
      size((total += Math.max(file.originalSize, file.size)));
      sizes.set(name, file.originalSize);
      return true;
    },
  });
  return Object.entries(files).map(([key, bytes]) => {
    const name = clean(key);
    if (bytes.length !== sizes.get(name)) throw new Error("压缩包内容不完整。");
    return new File([bytes], name);
  });
}

export async function importSolution(picked) {
  let files = Array.from(picked);
  size(files.reduce((s, f) => s + f.size, 0));
  const zip = files.length === 1 && extension(files[0].name) === "zip";
  if (zip) {
    try {
      files = await extract(files[0]);
    } catch (e) {
      throw new Error("ZIP 无法读取，请检查压缩包或解压后多选文件。" + e.message);
    }
  } else if (files.some((f) => !isDoc(f.name) && !isImage(f.name))) {
    throw new Error("请选择 Markdown、TXT 或包含配图的 ZIP 文件。");
  }
  const markdown = files.filter((f) => ["md", "markdown"].includes(extension(f.name)));
  const docs = zip && markdown.length ? markdown : files.filter((f) => isDoc(f.name));
  if (docs.length !== 1) throw new Error("每次导入一份 Markdown 或 TXT，可以同时选择配图。");
  const file = docs[0];
  if (file.size > textLimit) throw new Error("正文不能超过 1 MB。");
  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error("无法读取，请将文档另存为 UTF-8 后重试。");
  }
  const doc = parseText(raw, file.name);
  const prefix = file.name.slice(0, file.name.lastIndexOf("/") + 1);
  const missing = [];
  for (const path of referencedImages(doc)) {
    if (!path || path.split("/").includes("..")) {
      missing.push(path || "外部图片");
      continue;
    }
    const exact = files.find((f) => clean(f.name) === prefix + path);
    const matches = files.filter((f) => basename(clean(f.name)) === basename(path));
    const image = exact || (matches.length === 1 && matches[0]);
    if (image && isImage(image.name) && image.size) doc.images.push({ path, file: image, size: image.size });
    else missing.push(path);
  }
  if (doc.images.length > 100) throw new Error("配图最多 100 张。");
  return { doc, missing };
}

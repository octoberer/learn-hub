import { topics, products, topicById } from "../content/topics.js";
import { relationTypes } from "./library.js";

export const partSize = 3 * 1024 * 1024;
export const maxBytes = 25 * 1024 * 1024;
export const extensions = ["pdf", "docx", "pptx", "xlsx", "md", "txt", "csv", "png", "jpg", "jpeg", "webp"];
export const languages = ["中文", "英文", "日文", "中英双语", "其他"];
export const uploadId = /^u-[a-f0-9]{32}$/;

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function text(input, max, required = false) {
  if (typeof input !== "string" || input.length > max || (required && !input.trim())) {
    throw new InputError("请检查必填项和输入长度。");
  }
  return input.trim();
}

function select(ids, choices, min, max) {
  if (!Array.isArray(ids) || ids.length < min || ids.length > max ||
      new Set(ids).size !== ids.length || ids.some(id => !choices.some(s => s.id === id))) {
    throw new InputError("请检查知识主题和产品线。");
  }
  return ids;
}

export function fileInfo(name, size) {
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) throw new InputError("文件不能为空，最大支持 25 MB。");
  if (typeof name !== "string" || !name.trim() || name.length > 180 || /[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(name)) {
    throw new InputError("文件名无效或过长。");
  }
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  if (!extensions.includes(ext)) throw new InputError("暂不支持此文件格式。");
  return { name, size, ext };
}

export function verifyHeader(buffer, ext) {
  const magic = { pdf: "%PDF-", png: "\x89PNG\r\n\x1a\n", jpg: "\xff\xd8\xff", jpeg: "\xff\xd8\xff",
    docx: "PK\x03\x04", pptx: "PK\x03\x04", xlsx: "PK\x03\x04", webp: "RIFF" };
  const prefix = String.fromCharCode(...buffer.subarray(0, 12));
  if ((magic[ext] && !prefix.startsWith(magic[ext])) || (ext === "webp" && prefix.slice(8) !== "WEBP") ||
      (!magic[ext] && buffer.includes(0))) throw new InputError("文件内容与扩展名不匹配，请检查文件格式。");
}

export function normalizeRelations(related, available, self) {
  if (!Array.isArray(related)) throw new InputError("请检查关联资料。");
  const choices = new Set(available.map(s => s.id));
  return related.map(row => {
    if (!Array.isArray(row) || row[0] === self || !choices.delete(row[0])) {
      throw new InputError("关联资料已移除、重复或指向自身，请重新选择。");
    }
    const type = row[2] ?? relationTypes[0];
    if (!relationTypes.includes(type)) throw new InputError("请选择有效的关联类型。");
    return [row[0], text(row[1] ?? "", 120), type];
  });
}

// Keep the original ordered array format so existing uploads need no storage migration.
export function normalizeClassification(data) {
  const ids = select(data?.topics, topics, 1, topics.length);
  const primary = topicById(ids[0]);
  const direction = text(data.direction ?? "", 60);
  if ((data.dimension != null && data.dimension !== primary.dimension) ||
      (direction && !primary.directions.includes(direction))) {
    throw new InputError("请选择主主题对应的维度和细分方向。");
  }
  const tags = data.tags ?? [];
  if (!Array.isArray(tags) || tags.length > 8) throw new InputError("最多添加 8 个技术标签。");
  const unique = new Map();
  for (const value of tags) {
    const tag = text(value, 32, true);
    if (/[,，、]/.test(tag)) throw new InputError("请拆分技术标签。");
    if (!unique.has(tag.toLowerCase())) unique.set(tag.toLowerCase(), tag);
  }
  return {
    topics: ids, direction, tags: [...unique.values()],
    products: select(data.products ?? [], products, 0, products.length),
  };
}

export function normalizeUpload(data, available) {
  if (!data || typeof data !== "object") throw new InputError("缺少资料信息。");
  const title = text(data.title, 140, true);
  if (!languages.includes(data.language)) throw new InputError("请选择资料语言。");
  let url = "";
  let file;
  if (data.file) {
    file = fileInfo(data.file.name, data.file.size);
    if (data.url) throw new InputError("请只提交文件或链接中的一种。");
  } else {
    const raw = text(data.url, 2048, true);
    const invalid = new InputError("请输入有效的 HTTPS 原文链接。");
    let parsed;
    try { parsed = new URL(raw); } catch { throw invalid; }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.href.length > 2048) throw invalid;
    url = parsed.href;
  }
  const links = normalizeRelations(data.related ?? [], available);
  return {
    title, url, file, language: data.language, kind: file ? file.ext.toUpperCase() : "链接",
    question: text(data.question ?? "", 140) || title,
    publisher: text(data.publisher ?? "", 60) || (file ? "团队文件" : new URL(url).hostname),
    section: text(data.section ?? "", 160), context: text(data.context ?? "", 1000),
    ...normalizeClassification(data), related: links,
  };
}

export function validatePublication(item, available) {
  if (item.url && available.some(s => s.url?.startsWith("https://") && new URL(s.url).href === item.url)) {
    throw new InputError("资料库已收录这个链接。", 409);
  }
  if (item.related.some(([id]) => !available.some(s => s.id === id))) throw new InputError("有一份关联资料已被移除，请重新选择。", 409);
}

// Reuse publication validation without accepting client-supplied ownership,
// ratings, storage keys, attachments or community metrics.
export function normalizeEdit(data, item, available) {
  const allowed = ["title", "question", "publisher", "language", "section", "context", "scope",
    "topics", "dimension", "direction", "products", "tags", "related"];
  if (!item.file) allowed.push("url");
  if (item.community) allowed.push("author");
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      Object.keys(data).some(key => !allowed.includes(key))) {
    throw new InputError("资料编辑字段无效。");
  }
  const others = available.filter(entry => entry.id !== item.id);
  const draft = normalizeUpload({ ...data, file: item.file }, others);
  validatePublication(draft, others);
  const { title, publisher, question, language, context, section, topics, direction, products, tags, related } = draft;
  const changes = { title, publisher, question, language, context, section, topics, direction, products, tags, related,
    scope: text(data.scope ?? "", 1000) };
  if (!item.file) changes.url = data.url === item.url ? item.url : draft.url;
  if (item.community) changes.author = text(data.author, 100, true);
  return changes;
}

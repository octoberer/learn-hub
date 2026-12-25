import { products } from "../content/topics.js";
import { InputError, partSize } from "./upload.js";

export const solutionId = /^[a-f0-9]{32}$/;
export const textLimit = 1024 * 1024;
export const packageLimit = 20 * textLimit;
export const imageTypes = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};
export const extension = (path) => path.split(".").at(-1).toLowerCase();
export const isImage = (path) => Object.hasOwn(imageTypes, extension(path));
export const blankPart = () => ({ name: "", body: "" });
export const blankSolution = () => ({ title: "", summary: "", parts: [blankPart()], images: [] });

export function checkAuthor(account, accountId) {
  if (account.id !== accountId) throw new InputError("登录账号已变化，请刷新页面。", 403);
}

function field(s, max) {
  if (typeof s !== "string" || s.length > max) throw new InputError("请检查方案格式及字段长度。");
  return s;
}

export function validateSolution(input, publish) {
  const title = field(input?.title, 200).trim();
  const summary = field(input?.summary, 500).trim();
  if (!Array.isArray(input.parts) || !input.parts.length || input.parts.length > 200)
    throw new InputError("请保留 1 至 200 章。");
  const parts = input.parts.map((p) => ({ name: field(p?.name, 200).trim(), body: field(p?.body, textLimit) }));
  if (!title && !summary && !parts.some((p) => p.name || p.body.trim())) throw new InputError("请先填写方案内容。");
  if (publish && (!title || !parts.some((p) => p.body.trim()))) throw new InputError("发布前请填写标题和正文。");
  if (new TextEncoder().encode(parts.map((p) => p.body).join("")).length > textLimit)
    throw new InputError("正文最多 1 MB。");
  if (!Array.isArray(input.images) || input.images.length > 100) throw new InputError("配图最多 100 张。");
  const names = new Set();
  let size = 0;
  const images = input.images.map((image) => {
    const path = field(image?.path, 512);
    if (
      !isImage(path) ||
      names.has(path) ||
      /[\\\x00-\x1f]/.test(path) ||
      path.split("/").some((s) => !s || s === "." || s === "..")
    )
      throw new InputError("图片路径重复或不合法。");
    names.add(path);
    if (!Number.isSafeInteger(image.size) || image.size <= 0 || (size += image.size) > packageLimit)
      throw new InputError("图片总大小不能超过 20 MB。");
    if (
      !Array.isArray(image.chunks) ||
      image.chunks.length !== Math.ceil(image.size / partSize) ||
      !image.chunks.every((k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k))
    )
      throw new InputError("配图上传不完整。");
    return { path, size: image.size, chunks: image.chunks };
  });
  return { title, summary, parts, images };
}

export function documentUrl(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  const invalid = new InputError("请填写有效的 HTTPS 文档链接。");
  if (!/^https:\/\//i.test(raw) || /[\s\\]/.test(raw) || raw.length > 2048) throw invalid;
  let url;
  try { url = new URL(raw); } catch { throw invalid; }
  if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2048) throw invalid;
  return url.href;
}

export function validateLink(input, publish) {
  if (!input || Object.keys(input).some(k => !["title", "summary", "url", "products"].includes(k))) {
    throw new InputError("请通过外部文档链接登记方案。");
  }
  const url = documentUrl(input.url);
  const title = field(input.title, 200).trim();
  const summary = field(input.summary, 500).trim();
  if (publish && (!title || !summary)) throw new InputError("发布前请填写方案名称和解决的业务问题。");
  const ids = input.products ?? [];
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some(id => !products.some(p => p.id === id))) {
    throw new InputError("请选择有效的适用产品。");
  }
  return { url, title, summary, products: ids };
}

export function productNames(ids = []) {
  return products.filter(p => ids.includes(p.id)).map(p => p.name).join("、");
}

// Never send another author's draft metadata, including its existence, to the client.
export function solutionList(rows, account) {
  const results = [];
  for (const item of rows) {
    for (const slot of ["draft", "live"]) {
      const mine = item.owner === account.id;
      if (!item[slot] || (slot === "draft" && !mine)) continue;
      const { title, summary, count, updated, headings, kind, url, products } = item[slot];
      const fields = kind === "link" ? { url, products } : { count, headings };
      const draftInfo = slot === "draft" ? { version: item.draft.version, hasLive: !!item.live } : {};
      results.push({ id: item.id, author: item.author, mine, slot, title, summary, updated, ...fields, ...draftInfo });
    }
  }
  return results.sort((a, b) => b.updated.localeCompare(a.updated));
}

export function assertCurrent(item, account, base) {
  if (!item || item.owner !== account.id) throw new InputError("方案不存在或无权修改。", 403);
  if ((item.draft ?? item.live).version !== base)
    throw new InputError("方案已在别处更新，未覆盖新版。请保留当前内容，重新打开后核对。", 409);
}

export function updateSolutions(rows, account, id, base, version, publish) {
  const old = rows.find((a) => a.id === id);
  if (old || base) assertCurrent(old, account, base);
  const row = {
    id,
    owner: account.id,
    author: account.name,
    draft: publish ? null : version,
    live: publish ? version : (old?.live ?? null),
  };
  return [...rows.filter((r) => r.id !== id), row];
}

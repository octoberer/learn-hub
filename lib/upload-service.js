import "server-only";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { json, readMetadata } from "./api.js";
import { changeActivity, changeCuratedRatings, changeCatalogRows, getCatalogRows, readObject, writeObject, removeObject } from "./storage.js";
import { sources } from "../content/library.js";
import { beginPurge, editDocument, finishPurge, resolveCatalog, restoreDocument, trashDocument } from "./documents.js";
import { InputError, normalizeUpload, partSize, uploadId, validatePublication, verifyHeader } from "./upload.js";

const chunkKey = (id, part) => id + "-" + part + ".bin";
const draftKey = id => id + ".json";
function verifyId(id) {
  if (!uploadId.test(id)) throw new InputError("未找到资料。", 404);
}
function checkOwner(item, account) {
  if (!item) throw new InputError("资料已移除或不存在。", 404);
  if (item.owner !== account.id) throw new InputError("只能管理本人上传的资料。", 403);
}

async function publish(item) {
  await changeCatalogRows(items => {
    if (items.some(entry => entry.id === item.id)) return items;
    const { curated, uploads } = resolveCatalog(items);
    validatePublication(item, [...curated, ...uploads]);
    return [item, ...items];
  });
  return json({ id: item.id, complete: true }, 201);
}

export async function editUpload(request, id, account) {
  const input = await readMetadata(request);
  await changeCatalogRows(rows => editDocument(rows, id, account, input));
  return json({ id });
}

export async function startUpload(request, account) {
  const input = await readMetadata(request);
  // Only cross-links to team uploads need an early lookup. Publication
  // still checks duplicates and all links against the latest index.
  const hasTeamLinks = Array.isArray(input?.related) &&
    input.related.some(row => Array.isArray(row) && typeof row[0] === "string" && uploadId.test(row[0]));
  const available = hasTeamLinks ? resolveCatalog(await getCatalogRows()) : null;
  const item = {
    ...normalizeUpload(input, available ? [...available.curated, ...available.uploads] : sources),
    id: "u-" + randomUUID().replaceAll("-", ""), owner: account.id,
    author: account.name, uploaded: new Date().toISOString(),
  };
  if (!item.file) return publish(item);
  await writeObject(draftKey(item.id), JSON.stringify({ item, next: 0 }), null);
  return json({ id: item.id, complete: false });
}

async function loadDraft(id, account) {
  verifyId(id);
  const stored = await readObject(draftKey(id), true);
  if (!stored) throw new InputError("上传已结束或不存在。", 404);
  const { item, next } = JSON.parse(stored.data.toString());
  checkOwner(item, account);
  return { item, next, etag: stored.etag };
}

export async function uploadPart(request, id, account) {
  const { item, next, etag } = await loadDraft(id, account);
  if (Date.now() - Date.parse(item.uploaded) > 3600000) throw new InputError("上传已超时，请重新上传。", 409);
  const expected = Math.min(partSize, item.file.size - next * partSize);
  if (request.nextUrl.searchParams.get("part") !== String(next) || expected <= 0 ||
      Number(request.headers.get("content-length")) !== expected) throw new InputError("文件分段不完整，请重新上传。");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length !== expected) throw new InputError("文件长度不正确。");
  if (next === 0) verifyHeader(bytes, item.file.ext);
  // Each part is immutable. Only publish after the entire file has arrived.
  if (!await writeObject(chunkKey(id, next), bytes, null)) throw new InputError("请勿重复上传同一分段。", 409);
  if ((next + 1) * partSize < item.file.size) {
    if (!await writeObject(draftKey(id), JSON.stringify({ item, next: next + 1 }), etag)) throw new InputError("上传进度已变化。", 409);
    return json({ id, complete: false });
  }
  const result = await publish(item);
  await removeObject(draftKey(id)).catch(() => {});
  return result;
}

async function removeFile(item) {
  const { id } = item;
  if (item.file) {
    const count = Math.ceil(item.file.size / partSize);
    await Promise.all(Array.from({ length: count }, (_, part) => removeObject(chunkKey(id, part))));
    await removeObject(draftKey(id));
  }
}

export async function removeUpload(id, account, cancel, revision) {
  if (cancel) {
    const draft = await loadDraft(id, account);
    if ((await getCatalogRows()).some(s => s.id === id)) throw new InputError("资料已发布。", 409);
    await removeFile(draft.item);
  } else {
    await changeCatalogRows(rows => trashDocument(rows, id, account, revision));
  }
  return json({ removed: true });
}

export async function manageTrash(request, account) {
  if (request.headers.get("x-learn-hub-account") !== account.id) {
    throw new InputError("登录账号已切换，请刷新页面。", 401);
  }
  const input = await readMetadata(request, 512);
  if (input?.action === "restore") {
    await changeCatalogRows(rows => restoreDocument(rows, input.id, account, input.revision));
    return json({ restored: true });
  }
  if (input?.action !== "empty" || typeof input.snapshot !== "string") {
    throw new InputError("请确认要清空的资料。");
  }
  let batch;
  await changeCatalogRows(rows => {
    const result = beginPurge(rows, account, input.snapshot);
    batch = result.batch;
    return result.locked;
  });
  const ids = new Set(batch.map(row => row.id));
  const prune = rows => rows.some(row => ids.has(row.id)) ? rows.filter(row => !ids.has(row.id)) : rows;
  try {
    for (const item of batch) if (item.file) await removeFile(item);
    if (batch.some(item => !uploadId.test(item.id))) await changeCuratedRatings(prune);
    await changeActivity(prune);
    await changeCatalogRows(rows => finishPurge(rows, ids));
  } catch {
    throw new InputError("部分清理尚未完成。请刷新后再次清空回收站。", 503);
  }
  return json({ removed: ids.size });
}

export async function download(id) {
  verifyId(id);
  const item = (await getCatalogRows()).find(s => s.id === id);
  if (!item?.file || item.trashedAt || item.deleted) throw new InputError("文件已移除或不存在。", 404);
  const { size, name } = item.file;
  async function* contents() {
    for (let part = 0; part * partSize < size; part++) {
      const chunk = await readObject(chunkKey(id, part));
      if (!chunk || chunk.data.length !== Math.min(partSize, size - part * partSize)) throw new Error("分段不可用");
      yield chunk.data;
    }
  }
  const encoded = encodeURIComponent(name).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16));
  return new Response(Readable.toWeb(Readable.from(contents())), { headers: {
    "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "attachment; filename*=UTF-8''" + encoded,
    "Cache-Control": "private, no-store", "Content-Security-Policy": "sandbox",
    "Content-Length": String(size),
  } });
}

import "server-only";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { currentSession } from "./current-session.js";
import { changeUploads, getUploads, readObject, writeObject, removeObject } from "./storage.js";
import { sources } from "../content/library.js";
import { InputError, normalizeClassification, normalizeRelations, normalizeUpload, partSize, uploadId, validatePublication, verifyHeader } from "./upload.js";

export const json = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function authenticated(request, handler) {
  try {
    const { account, origin } = await currentSession();
    if (!account) return json({ error: "登录已过期，请重新登录。" }, 401);
    if (request.method !== "GET" && request.headers.get("origin") !== origin) return json({ error: "请求来源不匹配。" }, 403);
    return await handler(account);
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, error.status);
    return json({ error: "团队存储暂时不可用，请稍后重试。" }, 503);
  }
}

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
  await changeUploads(items => {
    if (items.some(entry => entry.id === item.id)) return items;
    validatePublication(item, [...sources, ...items]);
    return [item, ...items];
  });
  return json({ id: item.id, complete: true }, 201);
}

async function readMetadata(request) {
  if (Number(request.headers.get("content-length")) > 32000) throw new InputError("资料描述过长。");
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 32000) throw new InputError("资料描述过长。");
  try { return JSON.parse(raw); } catch { throw new InputError("资料格式有误。"); }
}

export async function editUpload(request, id, account) {
  verifyId(id);
  const input = await readMetadata(request);
  await changeUploads(items => {
    const item = items.find(s => s.id === id);
    checkOwner(item, account);
    if (input?.revision !== (item.revision ?? 0)) throw new InputError("资料已变动，请刷新页面后重试。", 409);
    if (Object.keys(input).length !== 2 || !("classification" in input || "related" in input)) {
      throw new InputError("请单独编辑分类或资料关联。");
    }
    const changes = "classification" in input
      ? normalizeClassification(input.classification)
      : { related: normalizeRelations(input.related, [...sources, ...items], id) };
    return items.map(s => s === item ? { ...s, ...changes, revision: input.revision + 1 } : s);
  });
  return json({ id });
}

export async function startUpload(request, account) {
  const input = await readMetadata(request);
  const item = {
    ...normalizeUpload(input, [...sources, ...await getUploads()]),
    id: "u-" + randomUUID().replaceAll("-", ""), owner: account.id,
    author: account.name, uploaded: new Date().toISOString(),
  };
  if (!item.file) return publish(item);
  await writeObject(draftKey(item.id), JSON.stringify({ item, next: 0 }), null);
  return json({ id: item.id, complete: false });
}

async function loadDraft(id, account) {
  verifyId(id);
  const stored = await readObject(draftKey(id));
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

export async function removeUpload(id, account, cancel) {
  verifyId(id);
  let item;
  if (cancel) {
    const draft = await loadDraft(id, account);
    if ((await getUploads()).some(s => s.id === id)) throw new InputError("资料已发布。", 409);
    item = draft.item;
  } else {
    await changeUploads(items => {
      item = items.find(s => s.id === id);
      checkOwner(item, account);
      return items.filter(s => s.id !== id).map(s => s.related.some(([other]) => other === id)
        ? { ...s, related: s.related.filter(([other]) => other !== id), revision: (s.revision ?? 0) + 1 } : s);
    });
  }
  if (item.file) {
    const count = Math.ceil(item.file.size / partSize);
    await Promise.all(Array.from({ length: count }, (_, part) => removeObject(chunkKey(id, part))));
    await removeObject(draftKey(id));
  }
  return json({ removed: true });
}

export async function download(id) {
  verifyId(id);
  const item = (await getUploads()).find(s => s.id === id);
  if (!item?.file) throw new InputError("文件已移除或不存在。", 404);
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

import "server-only";
import { AwsClient } from "aws4fetch";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const index = "catalog.json";
const curatedRatings = "quality.json";
const folder = path.join(process.cwd(), ".learn-hub-data");
const etag = bytes => createHash("sha256").update(bytes).digest("hex");
const r2 = () => ({
  account: process.env.R2_ACCOUNT_ID?.trim(),
  bucket: process.env.R2_BUCKET?.trim(),
  accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim(),
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim(),
});

export function storageMode() {
  const values = Object.values(r2());
  if (values.every(Boolean)) return "r2";
  if (values.some(Boolean) || process.env.VERCEL || process.env.VERCEL_URL) return "unavailable";
  return "local";
}

async function request(key, method, body, headers = {}) {
  const { account, bucket, accessKeyId, secretAccessKey } = r2();
  if (storageMode() !== "r2" || !/^[0-9a-f]{32}$/.test(account) || !/^[a-z0-9-]+$/.test(bucket)) throw new Error("R2 配置不完整");
  const url = "https://" + account + ".r2.cloudflarestorage.com/" + bucket + "/library/" + key;
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 1 });
  const signed = await client.sign(url, { method, body, headers });
  const result = await fetch(signed, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!result.ok && ![404, 412].includes(result.status)) throw new Error("R2 " + method + " " + result.status);
  return result;
}

export async function readObject(key) {
  if (storageMode() === "local") {
    try {
      const data = await readFile(path.join(folder, key));
      return { data, etag: etag(data) };
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  const result = await request(key, "GET");
  if (result.status === 404) {
    const body = await result.text();
    if (body.includes("NoSuchBucket")) throw new Error("R2 存储桶不存在");
    return null;
  }
  if (!result.ok || !result.headers.get("etag")) throw new Error("R2 读取失败");
  return { data: Buffer.from(await result.arrayBuffer()), etag: result.headers.get("etag") };
}

export async function writeObject(key, body, expected) {
  if (storageMode() === "local") {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const temp = path.join(folder, randomUUID() + ".tmp");
    await writeFile(temp, body, { mode: 0o600 });
    await rename(temp, path.join(folder, key));
    return true;
  }
  const headers = expected === undefined ? {} : expected === null ? { "If-None-Match": "*" } : { "If-Match": expected };
  const result = await request(key, "PUT", body, headers);
  if (result.status === 412) return false;
  if (!result.ok) throw new Error("R2 写入失败");
  return true;
}

export async function removeObject(key) {
  if (storageMode() === "local") {
    try { await unlink(path.join(folder, key)); } catch (e) { if (e.code !== "ENOENT") throw e; }
  } else {
    const result = await request(key, "DELETE");
    if (!result.ok && result.status !== 404) throw new Error("R2 删除失败");
  }
}

async function readIndex(key) {
  const stored = await readObject(key);
  if (!stored) return { items: [], etag: null };
  const items = JSON.parse(stored.data.toString());
  if (!Array.isArray(items)) throw new Error("资料索引不可用");
  return { items, etag: stored.etag };
}
export const getUploads = async () => (await readIndex(index)).items;
export const getCuratedRatings = async () => (await readIndex(curatedRatings)).items;

async function applyChange(key, change) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { items, etag } = await readIndex(key);
    const updated = change(items);
    if (await writeObject(key, JSON.stringify(updated), etag)) return;
  }
  throw new Error("并发写入冲突");
}

// R2 uses conditional writes. The single-process local server serializes its changes.
let pending = Promise.resolve();
function changeIndex(key, change) {
  if (storageMode() !== "local") return applyChange(key, change);
  const next = pending.then(() => applyChange(key, change));
  pending = next.catch(() => {});
  return next;
}

export const changeUploads = change => changeIndex(index, change);
export const changeCuratedRatings = change => changeIndex(curatedRatings, change);

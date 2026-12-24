import "server-only";
import { readR2Object, requestR2, StorageConflict, writeR2Object } from "./r2.js";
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

export async function readObject(key, forUpdate = false) {
  if (storageMode() === "local") {
    try {
      const data = await readFile(path.join(folder, key));
      return { data, etag: etag(data) };
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  return readR2Object(r2(), key, forUpdate);
}

export async function writeObject(key, body, expected) {
  if (storageMode() === "local") {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const temp = path.join(folder, randomUUID() + ".tmp");
    await writeFile(temp, body, { mode: 0o600 });
    await rename(temp, path.join(folder, key));
    return true;
  }
  return writeR2Object(r2(), key, body, expected);
}

export async function removeObject(key) {
  if (storageMode() === "local") {
    try { await unlink(path.join(folder, key)); } catch (e) { if (e.code !== "ENOENT") throw e; }
  } else {
    const result = await requestR2(r2(), key, "DELETE");
    if (!result.ok && result.status !== 404) throw new Error("R2 删除失败");
  }
}

async function readIndex(key, forUpdate = false) {
  const stored = await readObject(key, forUpdate);
  if (!stored) return { items: [], etag: null };
  const items = JSON.parse(stored.data.toString());
  if (!Array.isArray(items)) throw new Error("资料索引不可用");
  return { items, etag: stored.etag };
}
export const getUploads = async () => (await readIndex(index)).items;
export const getCuratedRatings = async () => (await readIndex(curatedRatings)).items;

async function applyChange(key, change) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { items, etag } = await readIndex(key, true);
      const updated = change(items);
      if (updated === items || await writeObject(key, JSON.stringify(updated), etag)) return updated;
    } catch (error) {
      if (!(error instanceof StorageConflict)) throw error;
    }
  }
  console.warn("R2 index update exhausted conditional retries", key.startsWith("personal-") ? "personal" : key);
  throw new StorageConflict();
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
export const getActivity = async () => (await readIndex("activity.json")).items;
export const changeActivity = change => changeIndex("activity.json", change);

// The key comes exclusively from the authenticated session, never from a request path.
function personalKey(account) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(account.id)) throw new Error("无效账号");
  return "personal-" + account.id + ".json";
}
export const getPersonalRecords = async account => (await readIndex(personalKey(account))).items;
export const changePersonalRecords = (account, change) => changeIndex(personalKey(account), change);

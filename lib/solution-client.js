import { partSize } from "./upload.js";
import { referencedImages } from "./solution-markdown.js";
import { validateSolution } from "./solutions.js";

async function request(options) {
  const res = await fetch("/api/solutions", options);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "请求失败，请检查网络后重试。");
  return data;
}

export function publishDraft(row, accountId, title) {
  return request({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId, id: row.id, base: row.version, action: "publishDraft", title }),
  });
}

export async function persist(doc, accountId, entry, action) {
  const paths = referencedImages(doc);
  const images = [];
  for (const { path, size, file, chunks } of doc.images) {
    if (!paths.has(path)) continue;
    if (chunks) {
      images.push({ path, size, chunks });
      continue;
    }
    const hashes = [];
    for (let pos = 0; pos < size; pos += partSize) {
      const result = await request({
        method: "PUT",
        headers: { "x-account": accountId },
        body: file.slice(pos, pos + partSize),
      });
      hashes.push(result.hash);
    }
    images.push({ path, size, chunks: hashes });
  }
  const clean = validateSolution({ ...doc, images }, action === "publish");
  const result = await request({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId, id: entry?.id ?? null, base: entry?.version ?? null, action, doc: clean }),
  });
  return {
    ...result,
    doc: {
      ...clean,
      images: images.map((img, i) => ({
        ...img,
        url: "/api/solutions/" + result.id + "/" + i + "?v=" + result.version,
      })),
    },
  };
}

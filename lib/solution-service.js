import "server-only";
import { randomUUID } from "node:crypto";
import { changeSolutions, getSolutions, readObject } from "./storage.js";
import { InputError, partSize } from "./upload.js";
import {
  assertCurrent,
  checkAuthor,
  imageTypes,
  extension,
  solutionId,
  updateSolutions,
  validateLink,
} from "./solutions.js";

const uid = () => randomUUID().replaceAll("-", "");
const bodyKey = (version) => "solution-" + version + ".json";
const chunkKey = (owner, hash) => "media-" + owner + "-" + hash;

async function imageChunk(owner, image, index) {
  const chunk = await readObject(chunkKey(owner, image.chunks[index]));
  if (!chunk || chunk.data.length !== Math.min(partSize, image.size - index * partSize))
    throw new InputError("配图缺失，请重新上传。");
  return chunk.data;
}

export async function saveSolution(input, account) {
  checkAuthor(account, input?.accountId);
  const { id, base, action } = input;
  if (
    !["draft", "publish", "publishDraft"].includes(action) ||
    (action === "publishDraft" && id === null) ||
    (id !== null && (!solutionId.test(id) || !solutionId.test(base))) ||
    (id === null && base !== null)
  )
    throw new InputError("方案请求无效。");
  const publish = action !== "draft";
  let content = input.doc;
  if (id) {
    const row = (await getSolutions()).find(r => r.id === id);
    assertCurrent(row, account, base);
    if ((row.draft ?? row.live).kind !== "link") {
      throw new InputError("旧版方案仅供阅读，请另行登记文档链接。", 409);
    }
    if (action === "publishDraft") {
      if (!row.draft) throw new InputError("草稿已发布，请刷新方案库。", 409);
      const { title, summary, url, products } = row.draft;
      content = { title, summary, url, products };
    }
  }
  const doc = validateLink(content, publish);
  const key = id ?? uid(), version = uid();
  const meta = { version, kind: "link", ...doc, updated: new Date().toISOString() };
  await changeSolutions(rows => updateSolutions(rows, account, key, base, meta, publish));
  return { id: key, version };
}

export async function loadSolution(id, account, edit) {
  const row = (await getSolutions()).find((item) => item.id === id);
  if (!row) return null;
  const mine = row.owner === account.id;
  if (edit && !mine) return null;
  const meta = (edit && row.draft) || row.live;
  if (!meta) return null;
  const { title, summary, version, updated } = meta;
  const info = { id, author: row.author, mine, hasDraft: mine && !!row.draft, hasLive: !!row.live, version, updated };
  if (meta.kind === "link") {
    return { ...info, doc: { title, summary, url: meta.url, products: meta.products } };
  }
  const stored = await readObject(bodyKey(meta.version));
  if (!stored) throw new Error("无法读取方案");
  const images = meta.images.map(({ path, size, chunks }, index) => ({
    path,
    size,
    ...(edit ? { chunks } : {}),
    url: "/api/solutions/" + id + "/" + index + "?v=" + version,
  }));
  return {
    ...info,
    doc: { title, summary, parts: JSON.parse(stored.data.toString()), images },
  };
}

export async function serveImage(account, id, index, version) {
  const row = (await getSolutions()).find((r) => r.id === id);
  const meta = row?.draft?.version === version && row?.owner === account.id ? row.draft : row?.live;
  const image = meta && meta.version === version && /^\d{1,3}$/.test(index) && meta.images?.[Number(index)];
  if (!image) throw new InputError("配图不存在。", 404);
  let part = 0;
  const stream = new ReadableStream({
    async pull(controller) {
      controller.enqueue(await imageChunk(row.owner, image, part++));
      if (part === image.chunks.length) controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": imageTypes[extension(image.path)],
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { changeSolutions, getSolutions, readObject, removeObject, writeObject } from "./storage.js";
import { InputError, partSize } from "./upload.js";
import { blocks, referencedImages } from "./solution-markdown.js";
import {
  assertCurrent,
  checkAuthor,
  imageTypes,
  extension,
  solutionId,
  updateSolutions,
  validateSolution,
} from "./solutions.js";

const uid = () => randomUUID().replaceAll("-", "");
const bodyKey = (version) => "solution-" + version + ".json";
const chunkKey = (owner, hash) => "media-" + owner + "-" + hash;

export async function putImagePart(request, account) {
  checkAuthor(account, request.headers.get("x-account"));
  const length = Number(request.headers.get("content-length"));
  if (!length || length > partSize) throw new InputError("图片分段大小无效。");
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length !== length) throw new InputError("图片分段不完整。");
  const hash = createHash("sha256").update(bytes).digest("hex");
  // Identical bytes from the same author may already exist. All parts are immutable.
  await writeObject(chunkKey(account.id, hash), bytes, null);
  return { hash };
}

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
  let known = [];
  let content = input.doc;
  if (id) {
    const row = (await getSolutions()).find((r) => r.id === id);
    assertCurrent(row, account, base);
    known = (row.draft ?? row.live).images;
    if (action === "publishDraft") {
      // Only the title can change from the list. Use the saved body and image references.
      if (!row.draft) throw new InputError("草稿已发布，请刷新方案库。", 409);
      const stored = await readObject(bodyKey(row.draft.version));
      if (!stored) throw new InputError("草稿读取失败，请稍后再试。", 503);
      content = {
        title: input.title,
        summary: row.draft.summary,
        parts: JSON.parse(stored.data.toString()),
        images: known,
      };
    }
  }
  const doc = validateSolution(content, publish);
  if (publish) {
    for (const [index, part] of doc.parts.entries()) {
      try {
        blocks(part.body);
      } catch (error) {
        throw new InputError("第 " + (index + 1) + " 章 · " + error.message);
      }
    }
    for (const path of referencedImages(doc)) {
      if (!doc.images.some((i) => i.path === path))
        throw new InputError("发布前请补齐本地配图或移除引用（" + (path || "外部图片") + "）。");
    }
  }
  // Chunks must belong to this account and be complete before the index can point at them.
  for (const image of doc.images) {
    if (!known.some((x) => x.size === image.size && x.chunks.join() === image.chunks.join())) {
      for (const i of image.chunks.keys()) await imageChunk(account.id, image, i);
    }
  }
  const key = id ?? uid(),
    version = uid();
  const meta = {
    version,
    title: doc.title,
    summary: doc.summary,
    images: doc.images,
    count: doc.parts.length,
    headings: doc.parts.map((p) => p.name).join(" "),
    updated: new Date().toISOString(),
  };
  if (!(await writeObject(bodyKey(version), JSON.stringify(doc.parts), null))) throw new Error("写入失败");
  try {
    await changeSolutions((rows) => updateSolutions(rows, account, key, base, meta, publish));
  } catch (error) {
    // Only remove an uncommitted body on a definitive rejection, never on a timeout.
    if (error instanceof InputError) await removeObject(bodyKey(version)).catch(() => {});
    throw error;
  }
  return { id: key, version };
}

export async function loadSolution(id, account, edit) {
  const row = (await getSolutions()).find((item) => item.id === id);
  if (!row) return null;
  const mine = row.owner === account.id;
  if (edit && !mine) return null;
  const meta = (edit && row.draft) || row.live;
  if (!meta) return null;
  const stored = await readObject(bodyKey(meta.version));
  if (!stored) throw new Error("无法读取方案");
  const { title, summary, version, updated } = meta;
  const images = meta.images.map(({ path, size, chunks }, index) => ({
    path,
    size,
    ...(edit ? { chunks } : {}),
    url: "/api/solutions/" + id + "/" + index + "?v=" + version,
  }));
  return {
    id,
    author: row.author,
    mine,
    hasDraft: mine && !!row.draft,
    hasLive: !!row.live,
    version,
    updated,
    doc: { title, summary, parts: JSON.parse(stored.data.toString()), images },
  };
}

export async function serveImage(account, id, index, version) {
  const row = (await getSolutions()).find((r) => r.id === id);
  const meta = row?.draft?.version === version && row?.owner === account.id ? row.draft : row?.live;
  const image = meta && meta.version === version && /^\d{1,3}$/.test(index) && meta.images[Number(index)];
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

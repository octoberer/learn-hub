import { AwsClient } from "aws4fetch";

export class StorageConflict extends Error {}

export async function requestR2(config, key, method, body, headers = {}) {
  const { account, bucket, accessKeyId, secretAccessKey } = config;
  if (!accessKeyId || !secretAccessKey || !/^[0-9a-f]{32}$/.test(account) || !bucket || !/^[a-z0-9-]+$/.test(bucket)) {
    throw new Error("R2 配置不完整");
  }
  const url = "https://" + account + ".r2.cloudflarestorage.com/" + bucket + "/library/" + key;
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
  const signed = await client.sign(url, { method, body, headers });
  // Ask for the stored bytes. Proxies can weaken an ETag when compressing a GET.
  // Transport headers may be rewritten in transit and must stay out of the signature.
  if (method === "GET") signed.headers.set("Accept-Encoding", "identity");
  const result = await fetch(signed, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!result.ok && ![404, 412].includes(result.status)) throw new Error("R2 " + method + " " + result.status);
  return result;
}

const strong = /^"[\x21\x23-\x7e]+"$/;

export async function readR2Object(config, key, forUpdate = false) {
  let result = await requestR2(config, key, "GET");
  if (result.status === 404) {
    const body = await result.text();
    if (body.includes("NoSuchBucket")) throw new Error("R2 存储桶不存在");
    return null;
  }
  let etag = result.headers.get("etag");
  if (!result.ok || !etag) throw new Error("R2 读取失败");

  if (forUpdate && !strong.test(etag)) {
    // Drain rather than await cancellation of a potentially cloned fetch stream.
    // A weak tag alone cannot authorize an overwrite. Use only bytes returned
    // by a fresh read that R2 itself checked against the candidate strong tag.
    await result.arrayBuffer();
    const candidate = etag.replace(/^W\//, "");
    if (!strong.test(candidate)) throw new Error("R2 版本标记无效");
    result = await requestR2(config, key, "GET", undefined, { "If-Match": candidate });
    if (result.status === 404 || result.status === 412) {
      await result.arrayBuffer();
      throw new StorageConflict();
    }
    if (!result.ok || result.headers.get("etag")?.replace(/^W\//, "") !== candidate) {
      throw new Error("R2 无法确认对象版本");
    }
    etag = candidate;
  }
  return { data: Buffer.from(await result.arrayBuffer()), etag };
}

export async function writeR2Object(config, key, body, expected) {
  if (expected !== null && !strong.test(expected)) throw new Error("R2 需要有效的写入版本");
  const headers = expected === null ? { "If-None-Match": "*" } : { "If-Match": expected };
  const result = await requestR2(config, key, "PUT", body, headers);
  if (result.status === 412) {
    await result.arrayBuffer();
    return false;
  }
  if (!result.ok) throw new Error("R2 写入失败");
  return true;
}

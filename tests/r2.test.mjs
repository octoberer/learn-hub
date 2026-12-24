import test from "node:test";
import assert from "node:assert/strict";
import { readR2Object, StorageConflict, writeR2Object } from "../lib/r2.js";

const config = { account: "0".repeat(32), bucket: "fixture", accessKeyId: "test", secretAccessKey: "test" };
const key = "quality.json";
const get = () => readR2Object(config, key, true);
const put = etag => writeR2Object(config, key, "[]", etag);

test("R2 creates once and requests identity encoding before updating an existing object", async t => {
  let present = false;
  t.mock.method(globalThis, "fetch", async req => {
    const headers = req.headers;
    if (req.method === "GET") {
      assert.equal(headers.get("accept-encoding"), "identity");
      return present ? new Response("[1]", { headers: { etag: '"v1"' } }) : new Response(null, { status: 404 });
    }
    assert.equal(req.method, "PUT");
    assert.equal(headers.get("if-none-match"), present ? null : "*");
    assert.equal(headers.get("if-match"), present ? '"v1"' : null);
    present = true;
    return new Response();
  });
  assert.equal(await get(), null);
  assert.equal(await put(null), true);
  assert.equal(await put((await get()).etag), true);
});

test("a weak GET is revalidated at R2 and only the checked bytes and tag are used", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async req => {
    const expected = req.headers.get("if-match");
    calls.push([req.method, expected]);
    if (req.method === "PUT") return new Response();
    const result = new Response(expected ? "[1,2]" : "[1]", { headers: { etag: 'W/"v2"' } });
    return result.clone();
  });
  const stored = await get();
  assert.equal(stored.data.toString(), "[1,2]");
  assert.equal(await put(stored.etag), true);
  assert.deepEqual(calls, [["GET", null], ["GET", '"v2"'], ["PUT", '"v2"']]);
});

test("a changed or deleted object cannot be overwritten with a stale or weak ETag", async t => {
  const network = t.mock.method(globalThis, "fetch", async req => {
    if (!req.headers.has("if-match")) return new Response("[]", { headers: { etag: 'W/"old"' } });
    return new Response(null, { status: 412 });
  });
  await assert.rejects(get, StorageConflict);
  assert.equal(await put('"old"'), false);
  for (const etag of [undefined, "*", 'W/"old"', '"old", "new"']) await assert.rejects(put(etag));
  assert.equal(network.mock.callCount(), 3);
});

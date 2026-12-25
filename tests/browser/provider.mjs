// Preloaded only in the disposable server process. No outbound identity requests.
const original = globalThis.fetch;
const objects = new Map();
globalThis.fetch = async (input, options) => {
  const url = new URL(input.url || input);
  if (url.hostname === "127.0.0.1") return original(input, options);
  if (url.hostname === "0".repeat(32) + ".r2.cloudflarestorage.com") {
    const request = new Request(input, options);
    const key = url.pathname;
    const old = objects.get(key);
    if (request.method === "PUT") {
      if (old ? request.headers.get("if-match") !== old.etag : request.headers.get("if-none-match") !== "*")
        return new Response(null, { status: 412 });
      const etag = '"' + crypto.randomUUID() + '"';
      objects.set(key, { etag, body: await request.arrayBuffer() });
      return new Response(null, { headers: { etag } });
    }
    if (request.method === "DELETE") {
      objects.delete(key);
      return new Response(null, { status: 204 });
    }
    if (request.method === "GET")
      return old ? new Response(old.body, { headers: { etag: old.etag } }) : new Response(null, { status: 404 });
  }
  if (url.hostname === "open.feishu.cn") {
    if (url.pathname.endsWith("/oauth/token")) {
      return Response.json({ code: 0, access_token: JSON.parse(options.body).code });
    }
    if (url.pathname.endsWith("/user_info")) {
      const name = new Headers(options.headers).get("authorization").slice(7);
      return Response.json({ code: 0, data: { open_id: name, name: name === "author" ? "测试作者" : "测试读者" } });
    }
  }
  throw new Error("Unexpected external request in guide test");
};

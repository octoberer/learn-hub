import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

export const callbackPath = "/auth/feishu/callback";
const authorizationUrl = "https://accounts.feishu.cn/open-apis/authen/v1/authorize";
const tokenUrl = "https://open.feishu.cn/open-apis/authen/v2/oauth/token";
const identityUrl = "https://open.feishu.cn/open-apis/authen/v1/user_info";
const sessionCookie = "archipelago_session";
const flowCookie = "archipelago_flow";
const flowAge = 600;
const sessionAge = 8 * 60 * 60;

const files = new Map([
  ["/", [new URL("./dist/index.html", import.meta.url), "text/html; charset=utf-8"]],
  ["/style.css", [new URL("./public/style.css", import.meta.url), "text/css; charset=utf-8"]],
  ["/session.js", [new URL("./dist/session.js", import.meta.url), "text/javascript; charset=utf-8"]],
  ["/game.js", [new URL("./dist/game.js", import.meta.url), "text/javascript; charset=utf-8", true]],
  ["/campaign.js", [new URL("./dist/campaign.js", import.meta.url), "text/javascript; charset=utf-8", true]],
  ["/chart.js", [new URL("./dist/chart.js", import.meta.url), "text/javascript; charset=utf-8", true]],
]);

function nonce() {
  return randomBytes(32).toString("base64url");
}

function digest(value) {
  return createHash("sha256").update(value).digest("base64url");
}

function cookie(name, value, seconds, https) {
  const secure = https ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure}`;
}

function cookies(request) {
  const pairs = (request.headers.cookie ?? "").split(";").flatMap((item) => {
    const equals = item.indexOf("=");
    return equals > 0 ? [[item.slice(0, equals).trim(), item.slice(equals + 1).trim()]] : [];
  });
  return new Map(pairs);
}

function redirect(response, location, setCookies = []) {
  response.setHeader("Location", location);
  if (setCookies.length) response.setHeader("Set-Cookie", setCookies);
  response.writeHead(303).end();
}

function json(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

function fetchFeishu(url, options) {
  return fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(12000) });
}

export function parseOrigin(origin) {
  const url = new URL(origin);
  if (url.href !== `${url.origin}/` || !["https:", "http:"].includes(url.protocol)) {
    throw new Error("ARCHIPELAGO_ORIGIN 需要是无路径的 HTTP 或 HTTPS 地址。");
  }
  return url;
}

export function createHandler({ entry, hosted = false, aliases = [], env = process.env }) {
  const appId = env.FEISHU_APP_ID?.trim();
  const appSecret = env.FEISHU_APP_SECRET?.trim();
  const configured = Boolean(entry && appId && appSecret && (!hosted || entry.protocol === "https:"));
  const https = hosted || entry?.protocol === "https:";
  const redirectUri = entry ? entry.origin + callbackPath : null;
  const state = hosted
    ? cookieState(configured ? hkdfSync("sha256", appSecret, appId, "learn-hub.cookies.v1", 32) : null, entry?.origin)
    : memoryState();

  function loginError(response, reason) {
    redirect(response, "/?login_error=" + reason, [cookie(flowCookie, "", 0, https)]);
  }

  function startLogin(response, jar, route) {
    if (!configured) return loginError(response, "not_configured");
    const challenge = nonce();
    const verifier = nonce();
    const validRoute = /^#(?:map|quests|log|quest\/[a-z][a-z0-9-]*)$/.test(route ?? "");
    state.remove(jar.get(flowCookie), flowCookie);
    const transaction = state.issue(flowCookie, { challenge, verifier, route: validRoute ? route : "" }, flowAge);

    const url = new URL(authorizationUrl);
    url.search = new URLSearchParams({
      client_id: appId,
      response_type: "code",
      redirect_uri: redirectUri,
      scope: "contact:user.base:readonly",
      state: challenge,
      code_challenge: digest(verifier),
      code_challenge_method: "S256",
    }).toString();
    redirect(response, url.href, [cookie(flowCookie, transaction, flowAge, https)]);
  }

  async function finishLogin(response, jar, query) {
    const transaction = jar.get(flowCookie);
    const flow = state.read(transaction, flowCookie);
    if (!configured || !flow || query.get("state") !== flow.challenge) {
      return loginError(response, "invalid_state");
    }
    state.remove(transaction, flowCookie);
    const code = query.get("code");
    if (query.has("error") || !code) return loginError(response, "denied");

    try {
      const tokenResponse = await fetchFeishu(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          client_id: appId,
          client_secret: appSecret,
          code,
          redirect_uri: redirectUri,
          code_verifier: flow.verifier,
        }),
      });
      const token = await tokenResponse.json();
      if (!tokenResponse.ok || token.code !== 0 || typeof token.access_token !== "string" || !token.access_token) {
        const reason = new Map([
          [20002, "credentials"],
          [20009, "app_access"],
          [20010, "app_access"],
          [20028, "app_access"],
          [20069, "app_access"],
          [20071, "callback"],
        ]).get(token.code) ?? "provider";
        return loginError(response, reason);
      }
      const profileResponse = await fetchFeishu(identityUrl, {
        headers: { Authorization: "Bearer " + token.access_token },
      });
      const profile = await profileResponse.json();
      const info = profile.data;
      if (!profileResponse.ok || profile.code !== 0 || typeof info?.open_id !== "string" || !info.open_id) {
        return loginError(response, "profile");
      }
      const account = {
        id: digest(appId + "\n" + info.open_id),
        name: typeof info.name === "string" && info.name.trim() ? info.name.trim().slice(0, 80) : "飞书用户",
      };
      state.remove(jar.get(sessionCookie), sessionCookie);
      const session = state.issue(sessionCookie, { account }, sessionAge);
      redirect(response, "/" + flow.route, [cookie(flowCookie, "", 0, https), cookie(sessionCookie, session, sessionAge, https)]);
    } catch {
      loginError(response, "provider");
    }
  }

  return async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const base = entry?.origin ?? "https://learn-hub.invalid";
      const url = new URL(request.url, base);
      if (url.origin !== base) return json(response, 400, { error: "请求地址无效。" });
      const path = hosted && url.pathname === "/api/learn-hub"
        ? url.searchParams.get("__learn_hub_path") ?? request.query?.__learn_hub_path
        : url.pathname;
      url.searchParams.delete("__learn_hub_path");
      if (entry && request.headers.host !== entry.host) {
        if (["GET", "HEAD"].includes(request.method) && files.has(path) && aliases.includes(request.headers.host)) {
          response.writeHead(307, { Location: entry.origin + path + url.search }).end();
          return;
        }
        return json(response, 421, { error: hosted ? "请使用 Vercel 配置的站点域名访问。" : "使用启动时显示的入口地址访问。" });
      }
      const jar = cookies(request);
      const account = state.read(jar.get(sessionCookie), sessionCookie)?.account ?? null;

      if (request.method === "POST" && path === "/auth/logout") {
        if (!entry || request.headers.origin !== entry.origin) return json(response, 403, { error: "请求来源不匹配。" });
        state.remove(jar.get(sessionCookie), sessionCookie);
        state.remove(jar.get(flowCookie), flowCookie);
        return redirect(response, "/", [cookie(sessionCookie, "", 0, https), cookie(flowCookie, "", 0, https)]);
      }
      if (request.method === "GET") {
        if (path === "/api/session") return json(response, 200, { configured, account, hosted });
        if (path === "/auth/feishu") return startLogin(response, jar, url.searchParams.get("route"));
        if (path === callbackPath) return await finishLogin(response, jar, url.searchParams);
      }
      const file = files.get(path);
      if (!file || !["GET", "HEAD"].includes(request.method)) return json(response, 404, { error: "页面不存在。" });
      const [name, mime, requiresLogin] = file;
      if (requiresLogin && !account) return json(response, 401, { error: "请先登录。" });
      const contents = await readFile(name);
      response.writeHead(200, { "Content-Type": mime, "Content-Length": contents.length });
      response.end(request.method === "HEAD" ? undefined : contents);
    } catch {
      if (!response.headersSent) json(response, 500, { error: "服务未能处理该请求。" });
      else response.end();
    }
  };
}

function memoryState() {
  const records = new Map();
  const sweep = setInterval(() => {
    for (const [token, record] of records) if (record.expiresAt <= Date.now()) records.delete(token);
  }, 60_000);
  sweep.unref();
  return {
    issue(name, value, age) {
      const token = nonce();
      records.set(token, { name, value, expiresAt: Date.now() + age * 1000 });
      return token;
    },
    read(token, name) {
      const record = records.get(token);
      return record?.name === name && record.expiresAt > Date.now() ? record.value : null;
    },
    remove(token, name) {
      if (records.get(token)?.name === name) records.delete(token);
    },
  };
}

function cookieState(key, origin) {
  const purpose = (name) => Buffer.from(`${name}\n${origin}`);
  return {
    issue(name, value, age) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(purpose(name));
      const data = JSON.stringify({ value, expiresAt: Date.now() + age * 1000 });
      const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
    },
    read(token, name) {
      if (!key || !token || !/^[A-Za-z0-9_-]{39,4000}$/.test(token)) return null;
      try {
        const data = Buffer.from(token, "base64url");
        const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
        decipher.setAAD(purpose(name));
        decipher.setAuthTag(data.subarray(12, 28));
        const payload = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8"));
        return payload.expiresAt > Date.now() ? payload.value : null;
      } catch {
        return null;
      }
    },
    // The browser clears these cookies on logout; Feishu consumes each authorization code once.
    remove() {},
  };
}

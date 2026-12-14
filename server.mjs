import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

const localEnv = fileURLToPath(new URL("./.env", import.meta.url));
try {
  loadEnvFile(localEnv);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const appId = process.env.FEISHU_APP_ID?.trim();
const appSecret = process.env.FEISHU_APP_SECRET?.trim();
const configured = Boolean(appId && appSecret);
const port = Number(process.env.ARCHIPELAGO_PORT || 46827);
const bindHost = process.env.ARCHIPELAGO_BIND_HOST || "127.0.0.1";
const entry = new URL(process.env.ARCHIPELAGO_ORIGIN || `http://127.0.0.1:${port}`);
if (entry.href !== `${entry.origin}/` || !["https:", "http:"].includes(entry.protocol)) {
  throw new Error("ARCHIPELAGO_ORIGIN 需要是无路径的 HTTP 或 HTTPS 地址。");
}

const callbackPath = "/auth/feishu/callback";
const redirectUri = entry.origin + callbackPath;
const authorizationUrl = "https://accounts.feishu.cn/open-apis/authen/v1/authorize";
const tokenUrl = "https://open.feishu.cn/open-apis/authen/v2/oauth/token";
const identityUrl = "https://open.feishu.cn/open-apis/authen/v1/user_info";
const sessionCookie = "archipelago_session";
const flowCookie = "archipelago_flow";
const flowAge = 600;
const sessionAge = 8 * 60 * 60;
const flows = new Map();
const sessions = new Map();

const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/session.js", ["session.js", "text/javascript; charset=utf-8"]],
  ["/game.js", ["game.js", "text/javascript; charset=utf-8", true]],
  ["/campaign.js", ["campaign.js", "text/javascript; charset=utf-8", true]],
  ["/chart.js", ["chart.js", "text/javascript; charset=utf-8", true]],
]);

function nonce() {
  return randomBytes(32).toString("base64url");
}

function digest(value) {
  return createHash("sha256").update(value).digest("base64url");
}

function cookie(name, value, seconds) {
  const secure = entry.protocol === "https:" ? "; Secure" : "";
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

function loginError(response, reason) {
  redirect(response, "/?login_error=" + reason, [cookie(flowCookie, "", 0)]);
}

function fetchFeishu(url, options) {
  return fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(12000) });
}

function startLogin(response, jar, route) {
  if (!configured) return loginError(response, "not_configured");
  const transaction = nonce();
  const state = nonce();
  const verifier = nonce();
  const validRoute = /^#(?:map|quests|log|quest\/[a-z][a-z0-9-]*)$/.test(route ?? "");
  flows.delete(jar.get(flowCookie));
  flows.set(transaction, { state, verifier, route: validRoute ? route : "", expiresAt: Date.now() + flowAge * 1000 });

  const url = new URL(authorizationUrl);
  url.search = new URLSearchParams({
    client_id: appId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "contact:user.base:readonly",
    state,
    code_challenge: digest(verifier),
    code_challenge_method: "S256",
  }).toString();
  redirect(response, url.href, [cookie(flowCookie, transaction, flowAge)]);
}

async function finishLogin(response, jar, query) {
  const transaction = jar.get(flowCookie);
  const flow = flows.get(transaction);
  if (!configured || !flow || flow.expiresAt <= Date.now() || query.get("state") !== flow.state) {
    return loginError(response, "invalid_state");
  }
  flows.delete(transaction);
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
    sessions.delete(jar.get(sessionCookie));
    const session = nonce();
    sessions.set(session, { account, expiresAt: Date.now() + sessionAge * 1000 });
    redirect(response, "/" + flow.route, [cookie(flowCookie, "", 0), cookie(sessionCookie, session, sessionAge)]);
  } catch {
    loginError(response, "provider");
  }
}

const expirySweep = setInterval(() => {
  const now = Date.now();
  for (const records of [flows, sessions]) {
    for (const [key, value] of records) if (value.expiresAt <= now) records.delete(key);
  }
}, 60_000);
expirySweep.unref();

const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  if (request.headers.host !== entry.host) return json(response, 421, { error: "使用启动时显示的入口地址访问。" });

  try {
    const url = new URL(request.url, entry.origin);
    if (url.origin !== entry.origin) return json(response, 400, { error: "请求地址无效。" });
    const jar = cookies(request);
    const session = sessions.get(jar.get(sessionCookie));
    const account = session?.expiresAt > Date.now() ? session.account : null;

    if (request.method === "POST" && url.pathname === "/auth/logout") {
      if (request.headers.origin !== entry.origin) return json(response, 403, { error: "请求来源不匹配。" });
      sessions.delete(jar.get(sessionCookie));
      flows.delete(jar.get(flowCookie));
      return redirect(response, "/", [cookie(sessionCookie, "", 0), cookie(flowCookie, "", 0)]);
    }
    if (request.method === "GET") {
      if (url.pathname === "/api/session") return json(response, 200, { configured, account });
      if (url.pathname === "/auth/feishu") return startLogin(response, jar, url.searchParams.get("route"));
      if (url.pathname === callbackPath) return await finishLogin(response, jar, url.searchParams);
    }
    const file = files.get(url.pathname);
    if (!file || !["GET", "HEAD"].includes(request.method)) return json(response, 404, { error: "页面不存在。" });
    const [name, mime, requiresLogin] = file;
    if (requiresLogin && !account) return json(response, 401, { error: "请先登录。" });
    const contents = await readFile(new URL("./dist/" + name, import.meta.url));
    response.writeHead(200, { "Content-Type": mime, "Content-Length": contents.length });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch {
    if (!response.headersSent) json(response, 500, { error: "本地服务未能处理该请求。" });
    else response.end();
  }
});

server.listen(port, bindHost, () => {
  console.log(`系统群岛  ${entry.origin}`);
  console.log(`飞书回调  ${redirectUri}`);
  if (!configured) console.log("在 .env 填入 FEISHU_APP_ID 和 FEISHU_APP_SECRET 后重启服务。");
});

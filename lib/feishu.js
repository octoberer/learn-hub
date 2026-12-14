import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { safeReturnPath } from "./paths.js";

const provider = {
  authorize: "https://accounts.feishu.cn/open-apis/authen/v1/authorize",
  token: "https://open.feishu.cn/open-apis/authen/v2/oauth/token",
  profile: "https://open.feishu.cn/open-apis/authen/v1/user_info",
};
const providerErrors = new Map([
  [20002, "credentials"], [20009, "app_access"], [20010, "app_access"],
  [20028, "app_access"], [20069, "app_access"], [20071, "callback"],
]);
const callbackPath = "/auth/feishu/callback";
export const sessionCookie = "archipelago_session";
const flowCookie = "archipelago_flow";
const flowAge = 600;
const sessionAge = 8 * 60 * 60;
const digest = (value) => createHash("sha256").update(value).digest("base64url");
const nonce = () => randomBytes(32).toString("base64url");

function config() {
  const deployHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const hosted = process.env.VERCEL === "1" || Boolean(deployHost);
  const fallback = deployHost ? `https://${deployHost}` : `http://127.0.0.1:${process.env.ARCHIPELAGO_PORT || 46827}`;
  const entry = new URL(process.env.ARCHIPELAGO_ORIGIN?.trim() || fallback);
  if (!["https:", "http:"].includes(entry.protocol) || entry.href !== `${entry.origin}/`) {
    throw new Error("ARCHIPELAGO_ORIGIN 需要是不含路径的 HTTP 或 HTTPS 地址。");
  }
  const { origin } = entry;
  const appId = process.env.FEISHU_APP_ID?.trim();
  const appSecret = process.env.FEISHU_APP_SECRET?.trim();
  const secure = entry.protocol === "https:";
  const configured = Boolean(appId && appSecret && (!hosted || secure));
  const key = configured ? hkdfSync("sha256", appSecret, appId, "learn-hub.cookies.v1", 32) : null;
  return { appId, appSecret, configured, origin, host: entry.host, secure, hosted, key };
}

function purpose(name, settings) {
  return Buffer.from(`${name}\n${settings.origin}`);
}

function seal(value, name, age, settings) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", settings.key, iv);
  cipher.setAAD(purpose(name, settings));
  const data = JSON.stringify({ value, expiresAt: Date.now() + age * 1000 });
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function unseal(token, name, settings) {
  if (!settings.key || !token || !/^[A-Za-z0-9_-]{39,4000}$/.test(token)) return null;
  try {
    const data = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", settings.key, data.subarray(0, 12));
    decipher.setAAD(purpose(name, settings));
    decipher.setAuthTag(data.subarray(12, 28));
    const payload = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8"));
    return payload.expiresAt > Date.now() ? payload.value : null;
  } catch {
    return null;
  }
}

export function getSession(sessionToken) {
  const settings = config();
  const account = unseal(sessionToken, sessionCookie, settings)?.account ?? null;
  return { account, configured: settings.configured, hosted: settings.hosted, origin: settings.origin };
}

function setCookie(response, name, value, age, settings) {
  response.cookies.set(name, value, { httpOnly: true, sameSite: "lax", secure: settings.secure, path: "/", maxAge: age });
}

function redirect(location) {
  const response = NextResponse.redirect(location, 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function loginError(reason, settings) {
  const response = redirect(new URL("/?login_error=" + reason, settings.origin));
  setCookie(response, flowCookie, "", 0, settings);
  return response;
}

function checkHost(request, settings) {
  return request.headers.get("host")?.toLowerCase() === settings.host;
}

function wrongHost() {
  return Response.json({ error: "请用配置的站点地址发起飞书登录。" }, { status: 421 });
}

export function beginLogin(request) {
  const settings = config();
  if (!checkHost(request, settings)) return wrongHost();
  if (!settings.configured) return loginError("not_configured", settings);

  const challenge = nonce();
  const verifier = nonce();
  const route = safeReturnPath(request.nextUrl.searchParams.get("route"));
  const target = new URL(provider.authorize);
  target.search = new URLSearchParams({
    client_id: settings.appId,
    redirect_uri: settings.origin + callbackPath,
    response_type: "code",
    scope: "contact:user.base:readonly",
    state: challenge,
    code_challenge: digest(verifier),
    code_challenge_method: "S256",
  }).toString();
  const response = redirect(target);
  setCookie(response, flowCookie, seal({ challenge, verifier, route }, flowCookie, flowAge, settings), flowAge, settings);
  return response;
}

function fetchFeishu(url, options) {
  return fetch(url, { ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000) });
}

export async function completeLogin(request) {
  const settings = config();
  if (!checkHost(request, settings)) return wrongHost();
  const query = request.nextUrl.searchParams;
  const flow = unseal(request.cookies.get(flowCookie)?.value, flowCookie, settings);
  if (!flow || query.get("state") !== flow.challenge) return loginError("invalid_state", settings);
  const code = query.get("code");
  if (query.has("error") || !code) return loginError("denied", settings);

  try {
    const tokenResponse = await fetchFeishu(provider.token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: settings.appId,
        client_secret: settings.appSecret,
        code,
        redirect_uri: settings.origin + callbackPath,
        code_verifier: flow.verifier,
      }),
    });
    const token = await tokenResponse.json();
    if (!tokenResponse.ok || token.code !== 0 || typeof token.access_token !== "string" || !token.access_token) {
      return loginError(providerErrors.get(token.code) ?? "provider", settings);
    }
    const profileResponse = await fetchFeishu(provider.profile, {
      headers: { Authorization: "Bearer " + token.access_token },
    });
    const profile = await profileResponse.json();
    const info = profile.data;
    if (!profileResponse.ok || profile.code !== 0 || typeof info?.open_id !== "string" || !info.open_id) {
      return loginError("profile", settings);
    }
    const account = {
      id: digest(settings.appId + "\n" + info.open_id),
      name: typeof info.name === "string" && info.name.trim() ? info.name.trim().slice(0, 80) : "飞书用户",
    };
    const response = redirect(new URL(safeReturnPath(flow.route), settings.origin));
    setCookie(response, flowCookie, "", 0, settings);
    setCookie(response, sessionCookie, seal({ account }, sessionCookie, sessionAge, settings), sessionAge, settings);
    return response;
  } catch {
    return loginError("provider", settings);
  }
}

export function logout(request) {
  const settings = config();
  if (!checkHost(request, settings)) return wrongHost();
  if (request.headers.get("origin") !== settings.origin) {
    return Response.json({ error: "请求来源不匹配。" }, { status: 403 });
  }
  const response = redirect(new URL("/", settings.origin));
  setCookie(response, sessionCookie, "", 0, settings);
  setCookie(response, flowCookie, "", 0, settings);
  return response;
}

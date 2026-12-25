import { sections } from "../content/topics.js";
import { mowerPath } from "../content/mower.js";

function site(value, hosted) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.href !== url.origin + "/" ||
      (hosted && url.protocol !== "https:")) {
    throw new Error("请配置不含路径的站点地址，线上环境须使用 HTTPS。");
  }
  return url;
}

// Trust only server configuration. Never turn a request header into a callback URL.
export function siteOrigins(env = process.env) {
  const deployment = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
  const hosted = env.VERCEL === "1" || Boolean(deployment);
  const fallback = deployment ? "https://" + deployment : "http://127.0.0.1:" + (env.ARCHIPELAGO_PORT || 46827);
  const old = env.ARCHIPELAGO_ORIGIN?.trim();
  const primary = site(env.LEARN_HUB_ORIGIN?.trim() || old || fallback, hosted);
  const previous = old ? site(old, hosted) : null;
  const legacy = previous && previous.hostname !== primary.hostname ? previous : null;
  return { primary, legacy, hosted };
}

export function entryForHost(host, { primary, legacy }) {
  return legacy && host?.toLowerCase() === legacy.host ? legacy : primary;
}

export function domainRedirects(env = process.env) {
  if (!env.LEARN_HUB_ORIGIN?.trim() || !env.ARCHIPELAGO_ORIGIN?.trim()) return [];
  const { primary, legacy } = siteOrigins(env);
  if (!legacy) return [];
  // Keep /saved and its authentication flow on the old origin for local notes.
  const topics = sections.map(s => s.id).join("|");
  return [
    ["/", "/"], ["/upload", "/upload"], ["/:topic(" + topics + ")", "/:topic"],
    [mowerPath, mowerPath],
    ["/guides", "/guides"], ["/guides/:path+", "/guides/:path+"],
    ["/sources/:id", "/sources/:id"], ["/network/:id", "/sources/:id"], ["/overview", "/overview"],
  ].map(([source, destination]) => ({
    source, destination: primary.origin + destination, permanent: false,
    has: [{ type: "host", value: legacy.hostname.replaceAll(".", "\\.") }],
  }));
}

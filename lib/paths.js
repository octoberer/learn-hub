import { sections } from "../content/topics.js";

export function legacyPath(hash) {
  if (hash === "#log") return "/saved";
  if (hash === "#map" || hash === "#quests" || /^#quest\/[a-z][a-z0-9-]{0,59}$/.test(hash)) return "/";
  return null;
}

export function safeReturnPath(path) {
  if (typeof path !== "string") return "/";
  if (path === "/log") return "/saved";
  if (path === "/overview" || sections.some(s => "/" + s.id === path)) return path;
  return /^\/(?:upload|saved|(?:sources|network)\/[a-z][a-z0-9-]{0,59})?$/.test(path) ? path : "/";
}

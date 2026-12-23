export function legacyPath(hash) {
  if (hash === "#log") return "/saved";
  if (hash === "#map" || hash === "#quests" || /^#quest\/[a-z][a-z0-9-]{0,59}$/.test(hash)) return "/";
  return null;
}

export function safeReturnPath(path) {
  if (typeof path !== "string") return "/";
  if (path === "/log") return "/saved";
  return /^\/(?:rtk|laser|fleet|saved|sources\/[a-z][a-z0-9-]{0,59})?$/.test(path) ? path : "/";
}

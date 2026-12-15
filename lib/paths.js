export function legacyPath(hash) {
  if (hash === "#map") return "/map";
  if (hash === "#quests" || hash === "#log") return "/" + hash.slice(1);
  const mission = /^#quest\/([a-z][a-z0-9-]{0,59})$/.exec(hash);
  return mission ? "/quests/" + mission[1] : null;
}

export function safeReturnPath(path) {
  return /^\/(?:map|log|(?:quests|atlas|fleet)(?:\/[a-z][a-z0-9-]{0,59})?|worlds\/[a-z][a-z0-9-]{0,59}(?:\/[a-z][a-z0-9-]{0,59})?)?$/.test(path ?? "") ? path : "/";
}

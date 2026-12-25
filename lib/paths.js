import { sections } from "../content/topics.js";
import { mowerHref, mowerParts, mowerPath } from "../content/mower.js";
import { assignmentPath, readCase } from "./assignment.js";
import { isWeek } from "./weeks.js";

export function legacyPath(hash) {
  if (hash === "#log") return "/saved";
  if (hash === "#map" || hash === "#quests" || /^#quest\/[a-z][a-z0-9-]{0,59}$/.test(hash)) return "/";
  return null;
}

export function safeReturnPath(path) {
  if (typeof path !== "string") return "/";
  if (path === "/log") return "/saved";
  if (path === "/saved?tab=trash") return path;
  if (path === "/saved?tab=knowledge") return path;
  if (path === "/guides?tab=drafts" || path === "/guides?tab=team" || path === "/guides/new?import=1") return path;
  const archive = /^\/(recent|community)\?week=([^&]+)$/.exec(path);
  if (archive && isWeek(archive[2])) return path;
  if (path === mowerPath || mowerParts.some(part => mowerHref(part) === path || mowerHref(part) + "#reading" === path)) return path;
  if (path.startsWith(assignmentPath + "?case=") && readCase(path.slice(assignmentPath.length+6))) return path;
  if (/^\/guides(?:\/knowledge(?:\/[a-z][a-z0-9-]{0,49})?|\/new|\/[a-f0-9]{32}(?:\/edit)?)?$/.test(path)) return path;
  if (path === "/overview" || sections.some(s => "/" + s.id === path)) return path;
  return /^\/(?:upload|saved|sources\/[a-z][a-z0-9-]{0,59})?$/.test(path) ? path : "/";
}

import { InputError } from "./upload.js";

const day = time => Math.floor((time + 8 * 3600000) / 86400000); // Beijing time

export function parseActivity(input) {
  const { kind, id } = input ?? {};
  if (kind === "visit" && Object.keys(input).length === 1) return { kind, id: null };
  if ((kind === "view" || kind === "open" || kind === "view-open") && typeof id === "string" &&
      /^[a-z][a-z0-9-]{0,59}$/.test(id) && Object.keys(input).length === 2) return { kind, id };
  throw new InputError("无法识别浏览记录。");
}

// One row per account and source. A null source represents a visit to the site.
// Keep cumulative counts and just enough daily buckets for the 7/30 day views.
export function recordActivity(rows, account, { kind, id }, now = Date.now()) {
  if (kind === "view-open") {
    const viewed = recordActivity(rows, account, { kind: "view", id }, now);
    return recordActivity(viewed, account, { kind: "open", id }, now);
  }
  const previous = rows.find(r => r.viewer === account.id && r.id === id);
  const today = day(now);
  const key = kind + "At";
  const interval = kind === "visit" ? 15 * 60000 : 10000;
  if (previous?.[key] && day(previous[key]) === today && now - previous[key] < interval) return rows;
  const next = { views: 0, opens: 0, ...previous, viewer: account.id, name: account.name, id, [key]: now };
  if (kind !== "visit") {
    const days = (previous?.days ?? []).filter(d => d.day > today - 30);
    const current = { views: 0, opens: 0, ...days.find(d => d.day === today), day: today };
    const counter = kind === "view" ? "views" : "opens";
    next[counter]++;
    current[counter]++;
    next.days = [current, ...days.filter(d => d.day !== today)];
  }
  next.at = Math.max(previous?.at ?? 0, now);
  return [next, ...rows.filter(row => row !== previous)];
}

// The article audience contains only display names. Equal names can belong
// to different people and should not be merged.
function readerNames(rows) {
  return rows.toSorted((a, b) => b.at - a.at).map(row => row.name);
}

export function readers(rows, id) {
  return readerNames(rows.filter(row => row.id === id));
}

// The index is shared. Derive the personal flag only after the account is known.
export function withReaders(sources, rows, accountId) {
  const groups = rows && Map.groupBy(rows, row => row.id);
  return sources.map(source => {
    const activity = groups?.get(source.id) ?? [];
    return {
      ...source,
      readers: groups ? readerNames(activity) : null,
      openedByMe: groups && accountId ? activity.some(row => row.viewer === accountId && row.opens > 0) : null,
    };
  });
}

// Join only visible documents and current, explicitly attributed votes.
// No account identifiers or raw usage rows are returned to the client.
export function overview(activity, curated, uploads, ratings, period, now = Date.now()) {
  const firstDay = period ? day(now) - period + 1 : -Infinity;
  const documents = new Map([...curated, ...uploads].map(item => [item.id, item.question || item.title]));
  const people = new Map();
  function touch(user, name, at, id) {
    if (!user || !name || !at || (id && !documents.has(id))) return;
    if (!people.has(user)) people.set(user, { name, latest: 0, at: 0, items: new Map() });
    const person = people.get(user);
    if (at >= person.latest) Object.assign(person, { name, latest: at });
    if (day(at) < firstDay) return;
    person.at = Math.max(person.at, at);
    if (!id) return;
    if (!person.items.has(id)) person.items.set(id, { id, title: documents.get(id), views: 0, opens: 0, at: 0 });
    const item = person.items.get(id);
    item.at = Math.max(item.at, at);
    return item;
  }

  for (const row of activity) {
    const item = touch(row.viewer, row.name, row.at, row.id);
    if (!item) continue;
    for (const bucket of period ? row.days.filter(d => d.day >= firstDay) : [row]) {
      item.views += bucket.views;
      item.opens += bucket.opens;
    }
  }
  for (const upload of uploads) {
    const item = touch(upload.owner, upload.author, Date.parse(upload.uploaded), upload.id);
    if (item) item.uploaded = true;
  }
  for (const row of [...ratings, ...uploads.flatMap(item => item.ratings ?? [])]) {
    const item = touch(row.voter, row.name, row.at, row.id);
    if (item) item.rating = { verdict: row.verdict, reasons: row.reasons };
  }

  return [...people.values()].map(({ name, at, items }) => ({
    name, at, items: [...items.values()].sort((a, b) => b.at - a.at),
  })).sort((a, b) => b.at - a.at || a.name.localeCompare(b.name, "zh"));
}

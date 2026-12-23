export const recordKey = (account) => "learn-hub.library.v1." + account;
export const previousKey = (account) => "systems-archipelago.v1.feishu." + account;

export function readRecords(raw) {
  const entries = JSON.parse(raw || "{}");
  if (!entries || typeof entries !== "object" || Array.isArray(entries)) throw new Error("无法读取本机记录");
  return Object.fromEntries(Object.entries(entries)
    .filter(([id, item]) => /^[a-z][a-z0-9-]*$/.test(id) && item && typeof item === "object")
    .map(([id, item]) => [id, {
      saved: item.saved === true,
      note: typeof item.note === "string" ? item.note : "",
      opened: Number.isSafeInteger(item.opened) && item.opened > 0 ? item.opened : 0,
    }]));
}

// Keep the previous account store untouched, including any completed items.
export function previousNotes(raw) {
  if (!raw) return [];
  const data = JSON.parse(raw);
  const notes = [];
  function add(label, value) {
    if (typeof value === "string" && value.trim()) notes.push({ label, text: value });
  }
  add("个人目标", data?.goal);
  for (const [id, item] of Object.entries(data?.fleet ?? {})) add("Fleet · " + id, item?.note);
  for (const [id, item] of Object.entries(data?.notes ?? {})) add(id, item?.evidence);
  return notes;
}

export function exportText(sources, records, archive, origin = "") {
  const entries = sources.filter(({ id }) => records[id]?.saved || records[id]?.note?.trim());
  return ["# Learn Hub · 我的资料", ...entries.map(({ id, question, publisher, title, url }) =>
    ["## " + question, publisher + " · " + title, url.startsWith("/") ? origin + "/sources/" + id : url, records[id].note].filter(Boolean).join("\n\n")),
    ...archive.map(item => "## 早期笔记 · " + item.label + "\n\n" + item.text)].join("\n\n");
}

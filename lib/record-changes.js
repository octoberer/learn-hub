import { InputError } from "./upload.js";

const fields = new Set(["id", "saved", "importSaved", "note", "revision"]);

export function validateChanges(changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 100) throw new InputError("请选择要同步的资料。");
  const seen = new Set();
  for (const c of changes) {
    if (!c || typeof c.id !== "string" || !/^[a-z][a-z0-9-]{0,79}$/.test(c.id) || seen.has(c.id) ||
        Object.keys(c).some(k => !fields.has(k)) || !("note" in c || "saved" in c) ||
        ("saved" in c && typeof c.saved !== "boolean") ||
        ("importSaved" in c && (c.importSaved !== true || c.saved !== true)) ||
        ("note" in c) !== ("revision" in c) ||
        ("note" in c && (typeof c.note !== "string" || c.note.length > 10000 ||
          !Number.isSafeInteger(c.revision) || c.revision < 0))) {
      throw new InputError("收藏或笔记的格式有误。");
    }
    seen.add(c.id);
  }
  return changes;
}

// Keep an explicit false / empty note to distinguish a deletion from never imported.
// A stale note cannot overwrite a newer edit, even when the bookmark still changes.
export function applyChanges(rows, changes) {
  const byId = new Map(rows.map(item => [item.id, item]));
  const conflicts = [];
  let changed = false;
  for (const c of changes) {
    const item = { ...byId.get(c.id), id: c.id };
    if ("saved" in c && item.saved !== c.saved && (!c.importSaved || item.saved === undefined)) {
      item.saved = c.saved;
      changed = true;
    }
    if ("note" in c && c.note !== (item.note ?? "")) {
      if (c.revision === (item.revision ?? 0)) {
        item.note = c.note;
        item.revision = c.revision + 1;
        changed = true;
      } else {
        conflicts.push(c.id);
      }
    }
    if ("saved" in item || "note" in item) byId.set(item.id, item);
  }
  return { records: changed ? [...byId.values()] : rows, conflicts };
}

import { createHash } from "node:crypto";
import { sources } from "../content/library.js";
import { retired, retiredOn } from "../content/retired.js";
import { isAdmin } from "./admin.js";
import { InputError, normalizeClassification, normalizeEdit, normalizeRelations, uploadId, validatePublication } from "./upload.js";

const seeds = new Map(sources.map(item => [item.id, item]));

// An explicit null means restored. Never retire an admin's replacement URL.
function trashDate(row, id) {
  if (row?.trashedAt !== undefined) return row.trashedAt;
  return retired.has(id) && !row?.patch?.url ? retiredOn : null;
}

// Catalog rows contain uploads and sparse edits or deletion markers for
// built-in articles. Project them before computing links, counts or access.
export function resolveCatalog(rows) {
  const overrides = new Map(rows.filter(row => !uploadId.test(row.id)).map(row => [row.id, row]));
  const uploads = rows.filter(row => uploadId.test(row.id) && !row.trashedAt && !row.deleted);
  const curated = [];
  for (const source of sources) {
    const row = overrides.get(source.id);
    if (row?.deleted || trashDate(row, source.id)) continue;
    const item = row ? { ...source, ...row.patch, revision: row.revision } : source;
    // A corrected destination must not inherit the old page's verification or votes.
    if (item.url !== source.url) {
      item.checked = null;
      if (item.community) item.community = { unverified: true };
    }
    curated.push(item);
  }
  const live = new Set([...curated, ...uploads].map(item => item.id));
  function visibleLinks(item) {
    const related = item.related.filter(([id]) => live.has(id));
    return related.length === item.related.length ? item : { ...item, related };
  }
  return { curated: curated.map(visibleLinks), uploads: uploads.map(visibleLinks) };
}

export function isAvailable(rows, id) {
  const row = rows.find(item => item.id === id);
  if (row?.deleted || trashDate(row, id)) return false;
  return uploadId.test(id) ? !!row : seeds.has(id);
}

export function canManage(item, account) {
  if (!account?.id) return false;
  return uploadId.test(item.id) ? item.owner === account.id : seeds.has(item.id) && isAdmin(account);
}

export function publicDocument(item, account) {
  const { owner, ratings, trashedAt, ...fields } = item;
  const uploaded = uploadId.test(item.id);
  return {
    ...fields, creator: uploaded ? item.author : "Learn Hub",
    mine: uploaded && !!account?.id && owner === account.id,
    canManage: canManage(item, account),
    url: item.file ? "/api/uploads/" + item.id : item.url,
  };
}

function ownedDocument(rows, id, account, revision) {
  const { curated, uploads } = resolveCatalog(rows);
  const all = [...curated, ...uploads];
  const item = all.find(s => s.id === id);
  if (!item) throw new InputError("资料已删除或不存在。", 404);
  if (!canManage(item, account)) throw new InputError("你没有管理这份资料的权限。", 403);
  if (revision !== (item.revision ?? 0)) throw new InputError("资料已变动，请刷新页面后重试。", 409);
  return { item, all };
}

export function editDocument(rows, id, account, input) {
  const { item, all } = ownedDocument(rows, id, account, input?.revision);
  if (Object.keys(input).length !== 2) throw new InputError("请检查资料编辑字段。");
  let changes;
  if ("details" in input) changes = normalizeEdit(input.details, item, all);
  else if ("classification" in input) changes = normalizeClassification(input.classification);
  else if ("related" in input) changes = { related: normalizeRelations(input.related, all, id) };
  else throw new InputError("请选择要编辑的内容。");

  const revision = input.revision + 1;
  const current = rows.find(row => row.id === id);
  // The edit form cannot show trashed targets. Keep those links until restoration or purge.
  if (changes.related) {
    const original = current?.patch?.related ?? current?.related ?? seeds.get(id)?.related ?? [];
    const visible = new Set(item.related.map(([target]) => target));
    original.forEach((link, index) => {
      if (!visible.has(link[0])) changes.related.splice(index, 0, link);
    });
  }
  if (uploadId.test(id)) return rows.map(row => row.id === id ? { ...row, ...changes, revision } : row);
  const patch = { ...current?.patch };
  for (const [key, value] of Object.entries(changes)) {
    const original = current?.patch?.[key] ?? seeds.get(id)[key];
    if (JSON.stringify(original ?? "") !== JSON.stringify(value)) patch[key] = value;
  }
  return [...rows.filter(row => row.id !== id), { ...current, id, patch, revision }];
}

function upsert(rows, next) {
  if (!rows.some(row => row.id === next.id)) return [...rows, next];
  return rows.map(row => row.id === next.id ? next : row);
}

export function trashDocument(rows, id, account, revision, now = new Date().toISOString()) {
  ownedDocument(rows, id, account, revision);
  const row = rows.find(item => item.id === id);
  return upsert(rows, { ...row, id, trashedAt: now, revision: revision + 1 });
}

// Only return fields needed by the owner. Do not serialize raw ratings, patches or owner IDs.
export function trashFor(rows, account) {
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const id of retired.keys()) if (!byId.has(id)) byId.set(id, { id });
  const items = [];
  for (const row of byId.values()) {
    const { id, revision = 0 } = row;
    const trashedAt = trashDate(row, id);
    if (!trashedAt || row.deleted || !canManage(row, account)) continue;
    const item = seeds.has(id) ? { ...seeds.get(id), ...row.patch } : row;
    items.push({
      id, revision, trashedAt, title: item.title, publisher: item.publisher,
      url: item.file ? null : item.url, creator: seeds.has(id) ? "Learn Hub" : item.author,
      reason: row.trashedAt ? null : retired.get(id), purging: !!row.purging,
    });
  }
  items.sort((a, b) => b.trashedAt.localeCompare(a.trashedAt) || a.id.localeCompare(b.id));
  // Bind the confirmation to this exact set. A newly trashed document must survive a stale click.
  const snapshot = createHash("sha256").update(JSON.stringify(items)).digest("hex");
  return { items, snapshot };
}

export function restoreDocument(rows, id, account, revision) {
  const row = rows.find(item => item.id === id) ?? { id };
  if (!canManage(row, account)) throw new InputError("没有权限恢复这份资料。", 403);
  if (row.deleted || !trashDate(row, id)) throw new InputError("回收站里没有这份资料。", 404);
  if (row.purging || (row.revision ?? 0) !== revision) throw new InputError("资料已变动，请刷新后重试。", 409);
  const { curated, uploads } = resolveCatalog(rows);
  const item = seeds.has(id) ? { ...seeds.get(id), ...row.patch } : row;
  // Links to other trashed documents stay dormant until those are restored too.
  validatePublication({ ...item, related: [] }, [...curated, ...uploads]);
  return upsert(rows, { ...row, trashedAt: null, revision: revision + 1 });
}

// Lock the confirmed batch before deleting files. Interrupted cleanups can be retried,
// but a partially removed file must never be restored.
export function beginPurge(rows, account, snapshot) {
  const trash = trashFor(rows, account);
  if (!trash.items.length || snapshot !== trash.snapshot) throw new InputError("回收站已变动，请刷新后重新确认。", 409);
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const { id, trashedAt } of trash.items) {
    byId.set(id, { ...byId.get(id), id, trashedAt, purging: true });
  }
  return { locked: [...byId.values()], batch: trash.items.map(item => byId.get(item.id)) };
}

export function finishPurge(rows, ids) {
  const remaining = [];
  for (const row of rows) {
    if (ids.has(row.id) && row.purging) {
      if (seeds.has(row.id)) remaining.push({ id: row.id, deleted: true });
      continue;
    }
    const fields = row.patch ?? row;
    if (!fields.related?.some(([other]) => ids.has(other))) {
      remaining.push(row);
      continue;
    }
    const related = fields.related.filter(([other]) => !ids.has(other));
    const changes = row.patch ? { patch: { ...row.patch, related } } : { related };
    remaining.push({ ...row, ...changes, revision: (row.revision ?? 0) + 1 });
  }
  return remaining;
}

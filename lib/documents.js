import { sources } from "../content/library.js";
import { isAdmin } from "./admin.js";
import { InputError, normalizeClassification, normalizeEdit, normalizeRelations, uploadId } from "./upload.js";

// Catalog rows contain uploads and sparse edits or deletion markers for
// built-in articles. Project them before computing links, counts or access.
export function resolveCatalog(rows) {
  const overrides = new Map(rows.filter(row => !uploadId.test(row.id)).map(row => [row.id, row]));
  const uploads = rows.filter(row => uploadId.test(row.id));
  const curated = [];
  for (const source of sources) {
    const row = overrides.get(source.id);
    if (row?.deleted) continue;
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

const seedIds = new Set(sources.map(item => item.id));
export function isAvailable(rows, id) {
  const row = rows.find(item => item.id === id);
  return uploadId.test(id) ? !!row : seedIds.has(id) && !row?.deleted;
}

export function canManage(item, account) {
  if (!account?.id) return false;
  return uploadId.test(item.id) ? item.owner === account.id : seedIds.has(item.id) && isAdmin(account);
}

export function publicDocument(item, account) {
  const { owner, ratings, ...fields } = item;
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
  if (uploadId.test(id)) return rows.map(row => row.id === id ? { ...row, ...changes, revision } : row);
  const patch = { ...rows.find(row => row.id === id)?.patch };
  for (const [key, value] of Object.entries(changes)) {
    if (JSON.stringify(item[key] ?? "") !== JSON.stringify(value)) patch[key] = value;
  }
  return [...rows.filter(row => row.id !== id), { id, patch, revision }];
}

export function deleteDocument(rows, id, account, revision) {
  const { item } = ownedDocument(rows, id, account, revision);
  const remaining = rows.filter(row => row.id !== id).map(row => {
    const fields = row.patch ?? row;
    if (!fields.related?.some(([other]) => other === id)) return row;
    const related = fields.related.filter(([other]) => other !== id);
    const changes = row.patch ? { patch: { ...row.patch, related } } : { related };
    return { ...row, ...changes, revision: (row.revision ?? 0) + 1 };
  });
  if (!uploadId.test(id)) remaining.push({ id, deleted: true });
  return { item, remaining };
}

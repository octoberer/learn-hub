import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sources } from "../content/library.js";
import { deleteDocument, editDocument, isAvailable, publicDocument, resolveCatalog } from "../lib/documents.js";
import { connections, filterSources } from "../lib/library.js";
import { topics } from "../content/topics.js";
import { normalizeEdit } from "../lib/upload.js";

const owner = { id: "private-owner", name: "同名" };
const other = { id: "other", name: owner.name };
const admin = { id: "private-admin", name: "站点管理员" };
process.env.LEARN_HUB_ADMIN_HASHES = createHash("sha256").update(admin.id).digest("hex");
const upload = {
  id: "u-" + "a".repeat(32), owner: owner.id, author: owner.name, uploaded: "2026-12-22",
  title: "地图", question: "怎么画地图？", publisher: "原文平台", url: "https://example.org/1",
  related: [["routes", "路线"]], language: "中文", topics: ["geometry"], products: [], ratings: [{ voter: other.id }],
};
const details = { title: "新标题", language: "中文", topics: ["web"], url: "https://example.org/2",
  question: "如何同步数据？", context: "实测", section: "第二节", scope: "仅限示例", related: [["routes", "示例"]] };
const denied = status => error => error.status === status;

test("creators and public article authors are separate, without disclosing private IDs or votes", () => {
  for (const item of sources) {
    const view = publicDocument(item, admin);
    assert.equal(view.creator, "Learn Hub");
    assert.equal(view.author, item.author);
    assert.ok(view.canManage && !view.mine);
    assert.equal(publicDocument(item, owner).canManage, false);
  }
  const view = publicDocument(upload, owner);
  assert.equal(view.creator, owner.name);
  assert.ok(view.canManage && view.mine);
  assert.ok(!("owner" in view || "ratings" in view));
  assert.equal(filterSources([view], topics, { query: owner.name }).length, 1);
});

test("only the uploader can change a member article, including for namesakes and administrators", () => {
  for (const account of [admin, other, null]) {
    assert.equal(publicDocument(upload, account).canManage, false);
    assert.throws(() => editDocument([upload], upload.id, account, { revision: 0, details }), denied(403));
    assert.throws(() => deleteDocument([upload], upload.id, account, 0), denied(403));
  }
  for (const key of ["owner", "author", "ratings", "creator", "id", "uploaded", "file", "community", "canManage"]) {
    assert.throws(() => editDocument([upload], upload.id, owner, { revision: 0, details: { ...details, [key]: "fake" } }), denied(400));
  }
  const edited = editDocument([upload], upload.id, owner, { revision: 0, details });
  for (const key of ["id", "owner", "author", "uploaded", "ratings"]) assert.deepEqual(edited[0][key], upload[key]);
  assert.equal(edited[0].question, details.question);
  assert.throws(() => editDocument(edited, upload.id, owner, { revision: 0, details }), denied(409));
  assert.throws(() => deleteDocument(edited, upload.id, owner, 0), denied(409));
  assert.deepEqual(deleteDocument(edited, upload.id, owner, 1).remaining, []);
});

test("file metadata edits preserve original bytes and reject duplicate or unsafe links", () => {
  const file = { ...upload, file: { name: "file.pdf", size: 50, ext: "pdf" }, url: "" };
  const { url, ...fields } = details;
  const [result] = editDocument([file], file.id, owner, { revision: 0, details: fields });
  assert.deepEqual(result.file, file.file);
  assert.equal(result.url, "");
  assert.throws(() => normalizeEdit(details, file, sources), denied(400));
  for (const changes of [{ url: "javascript:no" }, { url: sources[0].url }, { related: [[upload.id]] }]) {
    assert.throws(() => normalizeEdit({ ...details, ...changes }, upload, [upload, ...sources]));
  }
});

test("all current curated entries can round-trip editable fields without changing their originals", () => {
  for (const item of sources) {
    const fields = Object.fromEntries(Object.entries(item).filter(([key]) =>
      ["title", "question", "publisher", "language", "section", "context", "scope", "topics",
        "direction", "products", "tags", "related", "url", "author"].includes(key)));
    const changes = normalizeEdit(fields, item, sources);
    assert.equal(changes.title, item.title);
    assert.equal(changes.url, item.url);
  }
});

test("curated overrides persist across reads, deletion removes links and cannot be reversed by a stale edit", () => {
  const original = sources.find(s => s.id === "routes");
  for (const who of [owner, other]) {
    assert.throws(() => editDocument([], original.id, who, { revision: 0, details }), denied(403));
    assert.throws(() => deleteDocument([], original.id, who, 0), denied(403));
  }
  const before = editDocument([upload], original.id, admin, { revision: 0, related: [[upload.id, "文档"]] });
  const changed = resolveCatalog(JSON.parse(JSON.stringify(before))).curated.find(s => s.id === original.id);
  assert.equal(changed.related[0][0], upload.id);
  assert.ok(!original.related.some(([id]) => id === upload.id));
  const after = deleteDocument(before, original.id, admin, 1).remaining;
  const { curated, uploads } = resolveCatalog(after);
  assert.ok(!isAvailable(after, original.id) && isAvailable(after, upload.id));
  assert.ok(!curated.find(s => s.id === original.id));
  for (const item of [...uploads, ...curated]) assert.ok(!item.related.some(([id]) => id === original.id));
  assert.deepEqual(connections(uploads[0], curated), []);
  assert.throws(() => editDocument(after, original.id, admin, { revision: 1, details }), denied(404));
  assert.throws(() => editDocument(after, upload.id, owner, { revision: 1, details }), denied(400));
});

test("a corrected external link cannot silently carry over checks and popularity from a previous site", () => {
  const original = sources.find(s => s.community);
  const result = editDocument([], original.id, admin, { revision: 0, details: { ...details, author: original.author } });
  const edited = resolveCatalog(result).curated.find(s => s.id === original.id);
  assert.equal(edited.checked, null);
  assert.deepEqual(edited.community, { unverified: true });
  assert.ok(original.checked && original.community.saves);
});

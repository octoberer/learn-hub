"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { products } from "../content/topics.js";
import { documentUrl, validateLink } from "../lib/solutions.js";
import { useLibrary } from "./frame.jsx";
import { Icon } from "./icons.jsx";

async function saveLink(accountId, entry, action, doc) {
  const response = await fetch("/api/solutions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId, id: entry?.id ?? null, base: entry?.version ?? null, action, doc }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.id) throw new Error(data?.error || "保存失败，请重试。");
  window.location.assign(action === "draft" ? "/guides?tab=drafts" : "/guides/" + data.id);
}

export function PublishLink({ entry, doc, disabled, onInvalid }) {
  const { accountId } = useLibrary();
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const item = doc ?? entry;

  function show() {
    setError("");
    if (doc) {
      try { validateLink(doc, true); }
      catch (e) { onInvalid(e.message); return; }
      onInvalid("");
    }
    dialog.current.showModal();
  }

  async function publish() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await saveLink(accountId, entry, doc ? "publish" : "publishDraft", doc);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="button green" disabled={disabled || busy} aria-haspopup="dialog" onClick={show}>
      发布到团队
    </button>
    <dialog className="sol-publish" ref={dialog} aria-label="发布到团队" onCancel={e => { if (busy) e.preventDefault(); }}>
      <h2>发布到团队</h2>
      <p><strong>{item.title}</strong><br />{item.url}</p>
      <p>{entry?.hasLive ? "这次发布将更新团队看到的方案信息。" : "团队成员将看到方案信息和链接。"}
        请确认原文档已向需要阅读的成员开放。</p>
      {error && <p role="alert" className="warning">{error}</p>}
      <div className="sol-actions">
        <button type="button" className="button" disabled={busy} onClick={() => dialog.current.close()}>取消</button>
        <button type="button" className="button green" disabled={busy} onClick={publish}>
          {busy ? "正在发布…" : "确认发布"}
        </button>
      </div>
    </dialog>
  </>;
}

export function SolutionLinkForm({ entry }) {
  const { accountId } = useLibrary();
  const [doc, setDoc] = useState(entry?.doc ?? { title: "", url: "", summary: "", products: [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const back = entry?.hasDraft ? "/guides?tab=drafts" : "/guides?tab=team";
  let preview;
  if (doc.url) {
    try { preview = documentUrl(doc.url); } catch { /* Validate when saving. */ }
  }
  function update(changes) {
    setError("");
    setDoc({ ...doc, ...changes });
  }
  async function saveDraft(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await saveLink(accountId, entry, "draft", validateLink(doc, false));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return <div className="link-solution">
    <Link href={back} prefetch={false}><Icon name="back" /> 方案库</Link>
    <h1>{entry ? "编辑方案信息" : "登记方案链接"}</h1>
    <p className="sol-muted">在飞书或其他平台维护正文。这里仅保存链接和方案信息，文档访问权限由原平台管理。</p>
    <form onSubmit={saveDraft} noValidate>
      <fieldset disabled={busy}>
        <label>文档链接
          <input type="url" required value={doc.url} maxLength={2048} placeholder="https://" autoComplete="off"
            onChange={e => update({ url: e.target.value })} />
        </label>
        {preview && <a href={preview} target="_blank" rel="noopener noreferrer" className="link-preview">
          <Icon name="open" size={14} /> 打开链接核对 · {new URL(preview).hostname}
        </a>}
        <label>方案名称
          <input value={doc.title} required maxLength={200} placeholder="例如　多机割草任务调度方案"
            onChange={e => update({ title: e.target.value })} />
        </label>
        <label>解决的业务问题
          <textarea required value={doc.summary} maxLength={500} rows={3} placeholder="简要描述使用场景、遇到的问题和方案要达到的效果。"
            onChange={e => update({ summary: e.target.value })} />
        </label>
        <fieldset className="link-products">
          <legend>适用产品 <span className="sol-muted">（选填，可多选）</span></legend>
          {products.map(p => <label key={p.id}>
            <input type="checkbox" checked={doc.products.includes(p.id)} onChange={e => update({
              products: e.target.checked ? [...doc.products, p.id] : doc.products.filter(id => id !== p.id),
            })} /> {p.name}
          </label>)}
        </fieldset>
        {error && <p className="warning" role="alert">{error}</p>}
        <div className="sol-row">
          <span className="sol-muted">草稿仅自己可见</span>
          <div className="sol-actions">
            <Link href={back} prefetch={false} className="button">取消</Link>
            <button className="button" type="submit">{busy ? "保存中…" : "保存草稿"}</button>
            <PublishLink doc={doc} entry={entry} onInvalid={setError} disabled={busy} />
          </div>
        </div>
      </fieldset>
    </form>
  </div>;
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { commentLimit, verdicts } from "../lib/quality.js";
import { Icon } from "./icons.jsx";

export function QualityLink({ quality, href }) {
  if (!quality) return null;
  const textOnly = quality.total - verdicts.reduce((n, v) => n + quality.counts[v.id], 0);
  const labels = verdicts.filter(v => quality.counts[v.id])
    .map(v => quality.counts[v.id] + " 人" + (v.id === "issue" ? "反馈问题" : v.id === "reference" ? "认为可参考" : "推荐"));
  if (textOnly) labels.push(textOnly + " 人文字评价");
  const label = labels.join(" · ") || "评价资料";
  return <Link className={"quality-link" + (quality.counts.issue ? " flagged" : "")} href={href + "#quality"} prefetch={false}>
    <Icon name={quality.counts.issue ? "issue" : "comment"} size={14} />
    {label}{quality.mine && " · 已评价"}
  </Link>;
}

export function Quality({ source, accountId }) {
  const router = useRouter();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [updated, setUpdated] = useState(null);
  // Show the write result immediately, then use the refreshed team totals.
  const summary = updated && updated.base === source.quality ? updated.value : source.quality;
  if (!summary) return <section id="quality" className="quality-card">
    <h2>资料质量</h2><p>团队评价暂时无法加载，请稍后刷新。</p>
  </section>;
  const selected = draft ?? summary.mine;
  const option = verdicts.find(v => v.id === selected?.verdict);
  const historical = summary.total - summary.reviews.length;
  const actions = summary.mine && !draft && <span className="review-actions">
    <button type="button" disabled={busy} className="text-action" onClick={() => edit(summary.mine)}>修改</button>
    <button type="button" disabled={busy} className="text-action" onClick={() => save(true)}>撤回评价</button>
  </span>;

  function edit(value) {
    setDraft(value);
    setError("");
    setFeedback("");
  }
  function toggleReason(name) {
    const { reasons } = selected;
    edit({ ...selected, reasons: reasons.includes(name) ? reasons.filter(s => s !== name) : [...reasons, name] });
  }
  async function save(remove) {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const response = await fetch("/api/quality/" + source.id, {
        method: remove ? "DELETE" : "PUT",
        headers: { "Content-Type": "application/json", "x-learn-hub-account": accountId },
        body: remove ? undefined : JSON.stringify(draft),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.quality) throw new Error(data?.error || "评价未保存，请稍后重试。");
      setUpdated({ base: source.quality, value: data.quality });
      setDraft(null);
      setFeedback(remove ? "已撤回评价" : summary.mine ? "已更新评价" : "已提交评价");
      router.refresh();
    } catch (e) {
      setError(e instanceof TypeError ? "无法连接资料库，请检查网络后重试。" : e.message);
    } finally {
      setBusy(false);
    }
  }

  return <section id="quality" className="quality-card" aria-labelledby="quality-title">
    <header>
      <h2 id="quality-title"><Icon name="comment" size={17} />资料质量</h2>
      <span>{summary.total ? summary.total + " 人评价" : "暂无评价"}</span>
    </header>
    <fieldset disabled={busy}>
      <div className="quality-options" role="group" aria-label="我的评价">
        {verdicts.map(v => <button key={v.id} type="button" aria-pressed={v === option} data-choice={v.id}
          onClick={() => edit({
            verdict: draft?.verdict === v.id ? null : v.id,
            reasons: !draft && summary.mine?.verdict === v.id ? summary.mine.reasons : [],
            comment: selected?.comment ?? "",
          })}>
          <span>{v.label} <span className="counter">{summary.counts[v.id]}</span></span>
          <small>{v.hint}</small>
        </button>)}
      </div>
      {draft && option && <div className="quality-reasons" role="group" aria-label="评价理由">
          <span>理由（选填，可多选）</span>
          {option.reasons.map(name => <button type="button" key={name} aria-pressed={draft.reasons.includes(name)}
            onClick={() => toggleReason(name)}>{draft.reasons.includes(name) && <Icon name="check" size={13} />}{name}</button>)}
      </div>}
      {(draft || !summary.mine) && <label className="quality-comment">
        <span>评价内容 <small>{draft?.comment?.length ?? 0} / {commentLimit}</small></span>
        <textarea rows={3} aria-label="评价内容" placeholder="可以直接写下看法，例如哪一段有帮助，或哪里需要核实。"
          maxLength={commentLimit} value={draft?.comment ?? ""}
          onChange={event => edit({ verdict: null, reasons: [], ...draft, comment: event.target.value })} />
      </label>}
      {draft ? <>
        <div className="quality-actions">
          <span>登录成员可看到你的飞书姓名和评价内容。</span>
          <button type="button" className="button green" disabled={!draft.verdict && !draft.comment?.trim()} onClick={() => save(false)}>
            {busy ? "保存中…" : summary.mine ? "更新评价" : "提交评价"}
          </button>
          <button type="button" className="button" onClick={() => edit(null)}>取消</button>
        </div>
      </> : summary.mine && !summary.reviews.some(r => r.mine) && <div className="quality-actions">
        <span>我的评价 · {option?.label ?? "文字评价"}{summary.mine.reasons.map(r => " · " + r)}</span>
        {actions}
      </div>}
    </fieldset>
    {feedback && <p role="status">{feedback}</p>}
    {error && <p role="alert" className="warning">{error}</p>}
    {summary.reviews.length > 0 && <ul className="review-list" aria-label="评价明细">
      {summary.reviews.map(({ name, verdict, reasons, comment, mine }, index) => <li key={index}>
        <strong>{name}{mine && "（我）"}</strong>
        {verdict && <span className="verdict" data-choice={verdict}>{verdicts.find(v => v.id === verdict).label}</span>}
        {reasons.length > 0 && <span>{reasons.join(" · ")}</span>}
        {mine && actions}
        {comment && <p className="review-comment">{comment}</p>}
      </li>)}
    </ul>}
    {historical > 0 && <p>其中 {historical} 条早期评价仅计入票数。</p>}
  </section>;
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { sections } from "../content/topics.js";
import { knowledge } from "../content/knowledge.js";
import { mowerHref, mowerPart, mowerPartsFor, mowerTitle } from "../content/mower.js";
import { assignmentPath, readCase } from "../lib/assignment.js";
import { useSearchParams } from "next/navigation";
import { furtherReading, sourcePath, topicPath } from "../lib/library.js";
import { Upload } from "./upload.jsx";
import { Quality } from "./quality.jsx";
import { Readers } from "./activity.jsx";
import { Icon } from "./icons.jsx";
import { useLibrary } from "./frame.jsx";
import { Bookmark, CommunityStats, Original, TopicLinks } from "./rows.jsx";

function FurtherReading({ links, suffix }) {
  const { featured, more } = furtherReading(links);
  function entry(item) {
    const credit = [item.label !== item.question && item.label, item.publisher, item.language].filter(Boolean);
    return <li key={item.id}>
      <Link prefetch={false} href={sourcePath(item.id) + suffix}>{item.question}</Link>
      <div className="reading-credit">{item.incoming && "关联了本文 · "}{credit.join(" · ")}</div>
      {item.reason && <p>{item.reason}</p>}
    </li>;
  }
  return <aside className="related" aria-labelledby="reading-heading">
    <h2 id="reading-heading"><Icon name="book" size={17} />延伸阅读</h2>
    {featured.length > 0 && <ul>{featured.map(entry)}</ul>}
    {more.length > 0 && <details>
      <summary>
        <span className="show-more">查看{featured.length > 0 && "其他"} {more.length} 篇关联资料</span>
        <span className="show-less">收起关联资料</span>
        <Icon name="down" size={15} />
      </summary>
      <ul>{more.map(entry)}</ul>
    </details>}
  </aside>;
}

export function Source({ source, topics, related, options }) {
  const { accountId, track, records, ready, update, pending, conflicts, resolve, flush, error: syncError, localWarning } = useLibrary();
  const params = new URLSearchParams(useSearchParams());
  params.delete("mode");
  const personal = params.get("from") === "saved";
  const origin = sections.find(t => t.id === params.get("from"));
  const keep = new URLSearchParams(params);
  keep.delete("from");
  const suffix = keep.size ? "?" + keep : "";
  const overview = params.get("from") === "overview";
  const guide = params.get("from") === "mower" && mowerPart(params.get("part"));
  const assignment = params.get("from") === "assignment";
  const subtopic = params.get("from") === "knowledge" && knowledge.find(t => t.id === params.get("guide"));
  const originParams = new URLSearchParams({ ref: source.id });
  if (subtopic?.id === "charging" || subtopic?.id === "feedback") {
    for (const field of ["scenario", "step"]) if (params.has(field)) originParams.set(field, params.get(field));
  }
  const reference = subtopic && subtopic.sources.includes(source.id) ? "?" + originParams + "#ref-" + source.id : "";
  const example = readCase(params.get("case")) ? "?case=" + params.get("case") : "";
  const parts = mowerPartsFor(source);
  const back = subtopic ? "/guides/knowledge/" + subtopic.id + reference :
    assignment ? assignmentPath + (example ? example + "&" : "?") + "ref=" + source.id + "#ref-" + source.id :
    guide ? mowerHref(guide) + "#references" :
    overview ? "/overview" + suffix : (personal ? "/saved" : topicPath(origin?.id)) + suffix;
  const parent = subtopic ? "专题 · " + subtopic.name : assignment ? "专题 · 多车任务分配与时间窗" :
    guide ? "专题 · " + guide.name : overview ? "使用概览" : personal ? "我的资料" : origin?.name || "全部资料";
  const note = records[source.id]?.note || "";
  const conflict = conflicts[source.id];
  function saveShortcut(event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey ||
        event.key.toLowerCase() !== "s" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!event.repeat) flush();
  }
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (!window.confirm("将《" + source.title + "》移入回收站？资料会从全站隐藏，可在「我的资料 → 回收站」恢复。")) return;
    setRemoving(true);
    try {
      const result = await fetch("/api/uploads/" + source.id + "?revision=" + (source.revision ?? 0), { method: "DELETE" });
      if (!result.ok) throw new Error((await result.json()).error);
      window.location.replace(back);
    } catch (failure) {
      setError(failure.message);
      setRemoving(false);
    }
  }
  if (editing && source.canManage) {
    return <Upload source={source} options={options} onCancel={() => setEditing(false)} />;
  }
  return <article className="source-page">
    <Link prefetch={false} className="return" href={back}><Icon name="back" />返回 {parent}</Link>
    <div className="heading">
      <h1>{source.question}</h1><Bookmark source={source} />
    </div>
    <div className="source-owner">
      <span className="creator">创建人 {source.creator}{source.uploaded && " · " + source.uploaded.slice(0, 10)}</span>
      {source.canManage && <>
        <button className="button" disabled={removing} onClick={() => { setError(""); setEditing(true); }}><Icon name="edit" />编辑资料</button>
        <button className="button remove-source" disabled={removing} onClick={remove}>{removing ? "正在删除…" : "删除资料"}</button>
      </>}
    </div>
    {error && <p role="alert" className="warning">{error}</p>}
    <div className="source-classification">
      <TopicLinks source={source} topics={topics} detail />
      {parts.length > 0 && <div className="guide-parts">
        <Icon name="layers" size={15} />专题 · {mowerTitle}
        {parts.map(part => <Link prefetch={false} key={part.id} href={mowerHref(part) + "#reading"}>{part.name}</Link>)}
      </div>}
      {source.tags?.length > 0 && <div className="source-tags">标签 {source.tags.map(tag =>
        <Link prefetch={false} key={tag} href={"/?q=" + encodeURIComponent(tag)}>#{tag}</Link>)}</div>}
    </div>
    <div className={related.length ? "reading-grid" : undefined}>
      <div>
        <section className="document">
          <header><Icon name="book" size={17} /><h2>原文资料</h2></header>
          <div className="document-body">
            <div className="reference">
              <div><div className="publication">{source.publisher}{source.community && " · " + source.author} · {source.language} · {source.kind}
                {source.published && <> · 发布于 <time dateTime={source.published}>{source.published}</time></>}
              </div>
                <h3>{source.title}</h3>
                <CommunityStats source={source} />
                {source.uploaded ? <div className="reference-meta"><Icon name="upload" size={14} /> {source.file ? source.file.name : new URL(source.url).hostname}</div> :
                <div className="reference-meta">{source.checked && <Icon name="check" size={14} />}{new URL(source.url).hostname}
                  {source.checked ? <> · 链接核对于 <time dateTime={source.checked}>{source.checked}</time></> : " · 新链接待核对"}
                </div>}
              </div>
              <Original primary source={source} />
            </div>
            {source.section && <div className="locator"><Icon name="search" /><div><strong>原文定位</strong><p>{source.section}</p></div></div>}
            {source.context && <><h3>{source.uploaded ? "推荐理由" : "与业务的关系"}</h3><p>{source.context}</p></>}
            {source.scope && <><h3>适用范围</h3><p>{source.scope}</p></>}
          </div>
          <Readers key={source.id} id={source.id} track={track} />
        </section>
        <Quality key={source.id} source={source} accountId={accountId} />
        <section className="notes">
          <h2><label htmlFor="note"><Icon name="edit" size={17} />我的笔记</label></h2>
          <textarea disabled={!ready} value={note} id="note" rows={5} maxLength={10000}
            placeholder="写下原文中的发现、疑问，或者与实际业务的差异…"
            aria-keyshortcuts="Control+S Meta+S" onKeyDown={saveShortcut}
            onBlur={flush} onChange={e => update(source.id, { note: e.target.value })} />
          {conflict !== undefined ? <div className="note-conflict">
            <strong>账号中的另一版笔记</strong>
            <p>{conflict || "另一台设备已清空这份笔记。"}</p>
            <button className="button" onClick={() => resolve(source.id, true)}>保存上方草稿</button>
            <button className="button" onClick={() => resolve(source.id, false)}>使用账号版本</button>
          </div> : <div className="note-status">
            <small role="status">{syncError ? "同步遇到问题，请在页面顶部重试。" : !ready ? "正在读取笔记…" :
              pending[source.id] === "saving" ? "正在同步…" :
              pending[source.id] === "waiting" ? (localWarning ? "等待同步…" : "草稿已暂存本机 · 等待同步") :
              note ? "已同步到飞书账号 · 仅自己可见" : "笔记自动随飞书账号同步，仅自己可见。"}</small>
            <small className="note-shortcut">Ctrl / ⌘ + S 立即保存</small>
          </div>}
        </section>
      </div>
      {related.length > 0 && <FurtherReading links={related} suffix={params.size ? "?" + params : ""} />}
    </div>
  </article>;
}

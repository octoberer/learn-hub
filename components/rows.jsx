"use client";

import Link from "next/link";
import { useLibrary } from "./frame.jsx";
import { Icon } from "./icons.jsx";
import { sourcePath, topicPath } from "../lib/library.js";

export function Bookmark({ source }) {
  const { records, update, ready } = useLibrary();
  const saved = records[source.id]?.saved || false;
  return <button className="button bookmark" disabled={!ready} aria-pressed={saved}
    aria-label={(saved ? "取消收藏" : "收藏") + source.question}
    onClick={() => update(source.id, { saved: !saved })}>
    <Icon name="star" filled={saved} /><span>{saved ? "已收藏" : "收藏"}</span>
  </button>;
}

export function Original({ source, primary = false }) {
  const { update } = useLibrary();
  const record = () => update(source.id, { opened: Date.now() });
  return <a className={primary ? "button green" : "original"} href={source.url} target="_blank"
    rel="noopener noreferrer" onClick={record} onAuxClick={event => { if (event.button === 1) record(); }}
    aria-label={"打开原文 " + source.title + "（新标签页）"}>
    {primary ? "打开原文" : source.title}<Icon name="open" size={primary ? 15 : 13} />
  </a>;
}

export function TopicLinks({ source, topics }) {
  return <span className="topic-links">{source.topics.map(id =>
    <Link key={id} className={"tag " + id} href={topicPath(id)}>{topics.find(t => t.id === id).name}</Link>
  )}</span>;
}

export function SourceRow({ source, topics, personal, from = "" }) {
  const { records } = useLibrary();
  const entry = records[source.id];
  const link = sourcePath(source.id) + from;
  return <li className="source-row">
    <div className="row-body">
      <h3><Link href={link}>{source.question}</Link></h3>
      <div className="byline"><span>{source.publisher}</span><span aria-hidden="true">·</span><Original source={source} /></div>
      <p className="location"><span>原文定位</span>{source.section}</p>
      <div className="attributes">
        <TopicLinks source={source} topics={topics} />
        <span className="meta">{source.language}</span><span className="meta">{source.kind}</span>
        {entry?.note?.trim() && <Link className="note-link" href={link + "#note"}><Icon name="edit" size={14} />笔记</Link>}
        {personal === "recent" && entry?.opened > 0 && <span>{new Date(entry.opened).toLocaleDateString("zh-CN")}</span>}
      </div>
      {personal && entry?.note?.trim() && <Link className="preview" href={link + "#note"}>{entry.note}</Link>}
    </div>
    <Bookmark source={source} />
  </li>;
}

export function Empty({ title, icon = "search", children }) {
  return <div className="empty"><Icon name={icon} size={30} /><h3>{title}</h3>{children}</div>;
}

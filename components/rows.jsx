"use client";

import Link from "next/link";
import { useState } from "react";
import { dimensionById, products } from "../content/topics.js";
import { useLibrary } from "./frame.jsx";
import { QualityLink } from "./quality.jsx";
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
  const { update, track } = useLibrary();
  const record = () => {
    update(source.id, { opened: Date.now() });
    // Opening the document must still work if usage storage is unavailable.
    track({ kind: "open", id: source.id }).catch(() => {});
  };
  return <a className={primary ? "button green" : "original"} href={source.url} target={source.file ? undefined : "_blank"} download={source.file?.name}
    rel="noopener noreferrer" onClick={record} onAuxClick={event => { if (event.button === 1) record(); }}
    aria-label={source.file ? "下载 " + source.file.name : "打开原文 " + source.title + "（新标签页）"}>
    {primary ? (source.file ? "下载文件" : "打开原文") : source.file?.name || source.title}<Icon name={source.file ? "download" : "open"} size={primary ? 15 : 13} />
  </a>;
}

export function TopicLinks({ source, topics, detail = false }) {
  const [primary, ...extra] = source.topics.map(id => topics.find(t => t.id === id));
  const dimension = dimensionById(primary.dimension);
  return <span className="topic-links">
    {detail && <span>主要归属</span>}
    <span className="main-topic">
      <Link prefetch={false} href={topicPath(dimension.id)}>{dimension.name}</Link> /{" "}
      <Link prefetch={false} href={topicPath(primary.id)}>{primary.name}</Link>
      {source.direction && <> / <Link prefetch={false} href={topicPath(primary.id) + "?direction=" + encodeURIComponent(source.direction)}>{source.direction}</Link></>}
    </span>
    {detail && !!extra.length && <span>关联主题</span>}
    {extra.map(t => <Link prefetch={false} key={t.id} className="tag" title={dimensionById(t.dimension).name + " · 关联主题"}
      href={topicPath(t.id)}>{t.name}</Link>)}
    {source.products.map(id => <Link prefetch={false} key={id} className="product-tag" href={topicPath(id)}>{products.find(p => p.id === id).name}</Link>)}
  </span>;
}

function ReadingStatus({ opened, file }) {
  if (opened == null) return <span className="read-state" title="暂时无法获取你的阅读记录">状态未知</span>;
  const action = file ? "点击下载" : "打开原文";
  return <span className="read-state" data-read={opened} title={"你" + (opened ? "已" : "尚未") + action}>
    {opened && <Icon name="check" size={13} />}{opened ? "已读" : "未读"}
  </span>;
}

function RowReaders({ source }) {
  const { audience } = useLibrary();
  const [expanded, setExpanded] = useState(false);
  const recent = audience[source.id];
  const names = recent && recent.length >= (source.readers?.length ?? 0) ? recent : source.readers;
  const limit = 3;
  return <span className="row-readers">
    <span><Icon name="eye" size={14} />{names ? names.length + " 人浏览" : "浏览记录暂不可用"}</span>
    {!!names?.length && <span>{(expanded ? names : names.slice(0, limit)).join("、")}</span>}
    {names?.length > limit && <button type="button" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}>{expanded ? "收起" : "另 " + (names.length - limit) + " 人"}</button>}
  </span>;
}

export function CommunityStats({ source }) {
  if (!source.community || source.uploaded) return null;
  if (source.community.unverified) return <div className="community-stats">原文链接已更新，热度待核对</div>;
  const { saves, likes, approvals, score, asOf } = source.community;
  return <div className="community-stats">
    <span>原站</span>
    {saves != null && <span><Icon name="star" size={14} />收藏 {saves.toLocaleString("zh-CN")}</span>}
    {likes != null && <span><Icon name="like" size={14} />点赞 {likes.toLocaleString("zh-CN")}</span>}
    {approvals != null && <span><Icon name="like" size={14} />赞同 {approvals.toLocaleString("zh-CN")}</span>}
    {score != null && <span><Icon name="trend" size={14} />帖子得分 {score.toLocaleString("zh-CN")}</span>}
    {likes == null && approvals == null && score == null && <span>点赞数未公开</span>}
    <time dateTime={asOf}>{asOf} 核对</time>
  </div>;
}

export function SourceRow({ source, topics, personal, from = "" }) {
  const { records } = useLibrary();
  const entry = records[source.id];
  const link = sourcePath(source.id) + from;
  return <li className="source-row">
    <div className="row-body">
      <div className="row-title">
        <h3><Link prefetch={false} href={link}>{source.question}</Link></h3>
        <ReadingStatus opened={entry?.opened > 0 || source.openedByMe} file={source.file} />
      </div>
      <div className="byline"><span>{source.publisher}{source.community && " · " + source.author}{source.published && <> · <time dateTime={source.published}>{source.published}</time></>}</span><span aria-hidden="true">·</span><Original source={source} /></div>
      <CommunityStats source={source} />
      {source.section && <p className="location"><span>原文定位</span>{source.section}</p>}
      <div className="attributes">
        <TopicLinks source={source} topics={topics} />
        <span className="creator">创建人 {source.creator}{source.uploaded && " · " + source.uploaded.slice(0, 10)}</span>
        <span className="meta">{source.language}</span><span className="meta">{source.kind}</span>
        <RowReaders source={source} />
        <QualityLink href={link} quality={source.quality} />
        {entry?.note?.trim() && <Link prefetch={false} className="note-link" href={link + "#note"}><Icon name="edit" size={14} />笔记</Link>}
        {personal === "recent" && entry?.opened > 0 && <span>{new Date(entry.opened).toLocaleDateString("zh-CN")}</span>}
      </div>
      {personal && entry?.note?.trim() && <Link prefetch={false} className="preview" href={link + "#note"}>{entry.note}</Link>}
    </div>
    <Bookmark source={source} />
  </li>;
}

export function Empty({ title, icon = "search", children }) {
  return <div className="empty"><Icon name={icon} size={30} /><h3>{title}</h3>{children}</div>;
}

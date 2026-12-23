"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sourcePath, topicPath } from "../lib/library.js";
import { Icon } from "./icons.jsx";
import { useLibrary } from "./frame.jsx";
import { Bookmark, Original, TopicLinks } from "./rows.jsx";

export function Source({ source, topics, related }) {
  const { records, ready, update, warning } = useLibrary();
  const params = useSearchParams();
  const personal = params.get("from") === "saved";
  const origin = topics.find(t => t.id === params.get("from"));
  const keep = new URLSearchParams(params);
  keep.delete("from");
  const suffix = keep.size ? "?" + keep : "";
  const back = (personal ? "/saved" : topicPath(origin?.id)) + suffix;
  const parent = personal ? "我的资料" : origin?.name || "全部资料";
  const note = records[source.id]?.note || "";
  return <article className="source-page">
    <Link className="return" href={back}><Icon name="back" />返回 {parent}</Link>
    <div className="heading">
      <h1>{source.question}</h1><Bookmark source={source} />
    </div>
    <TopicLinks source={source} topics={topics} />
    <div className="reading-grid">
      <div>
        <section className="document">
          <header><Icon name="book" size={17} /><h2>原文资料</h2></header>
          <div className="document-body">
            <div className="reference">
              <div><div className="publication">{source.publisher} · {source.language} · {source.kind}</div>
                <h3>{source.title}</h3>
                <div className="reference-meta"><Icon name="check" size={14} />{new URL(source.url).hostname} · 链接核对于 <time dateTime={source.checked}>{source.checked}</time></div>
              </div>
              <Original primary source={source} />
            </div>
            <div className="locator"><Icon name="search" /><div><strong>原文定位</strong><p>{source.section}</p></div></div>
            <h3>与业务的关系</h3>
            <p>{source.context}</p>
            <h3>适用范围</h3>
            <p>{source.scope}</p>
          </div>
        </section>
        <section className="notes">
          <h2><label htmlFor="note"><Icon name="edit" size={17} />我的笔记</label></h2>
          <textarea disabled={!ready} value={note} id="note" rows={5} maxLength={10000}
            placeholder="写下原文中的发现、疑问，或者与实际业务的差异…"
            onChange={e => update(source.id, { note: e.target.value })} />
          <small>{warning ? "请留意页面上方的本机存储提示。" : "笔记自动保存在当前浏览器，可在「我的资料」查看。"}</small>
        </section>
      </div>
      <aside className="related">
        <h2>相关问题</h2>
        {related.map(item => <div key={item.id}>
          <Link href={sourcePath(item.id) + (params.size ? "?" + params : "")}>{item.question}</Link>
          <p>{item.reason}</p>
          <span>{item.language}原文</span>
        </div>)}
      </aside>
    </div>
  </article>;
}

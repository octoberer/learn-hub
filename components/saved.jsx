"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { exportText } from "../lib/records.js";
import { Icon } from "./icons.jsx";
import { useLibrary } from "./frame.jsx";
import { SourceRow, Empty } from "./rows.jsx";
import { Trash } from "./trash.jsx";
import { knowledgeBookmarks } from "../content/knowledge.js";

export function Saved({ sources, topics, trash }) {
  const { records, archive, ready, error, pending } = useLibrary();
  const params = useSearchParams();
  const starred = sources.filter(s => records[s.id]?.saved);
  const notes = sources.filter(s => records[s.id]?.note?.trim());
  const recent = sources.filter(s => records[s.id]?.opened).sort((a, b) => records[b.id].opened - records[a.id].opened);
  const uploads = sources.filter(s => s.mine);
  const savedTopics = knowledgeBookmarks.filter(t => records[t.id]?.saved &&
    (!t.sources || sources.some(s => t.sources.includes(s.id))));
  const groups = [
    { id: "uploads", title: "我的上传", emptyTitle: "还没有上传资料", icon: "upload", items: uploads, empty: "你可以上传文件或分享外部原文。" },
    { id: "stars", title: "我的收藏", emptyTitle: "暂无收藏", icon: "star", items: starred, empty: "在资料旁点星标，就可以在这里找到原文。" },
    { id: "knowledge", title: "专题收藏", emptyTitle: "还没有收藏外部知识专题", icon: "book", items: savedTopics, empty: "在外部知识专题里点「收藏专题」，就可以在这里找到它。" },
    { id: "notes", title: "我的笔记", emptyTitle: "暂无笔记", icon: "edit", items: notes, empty: "打开资料库中的问题，就能在原文下方写笔记。" },
    { id: "recent", title: "最近打开", emptyTitle: "暂无打开记录", icon: "history", items: recent, empty: "在本站打开过的外部原文会显示在这里。" },
  ];
  if (archive.length) groups.push({ id: "archive", title: "早期笔记", icon: "archive", items: archive });
  const group = groups.find(g => g.id === params.get("tab")) ||
    groups.slice(1).find(g => g.items.length) || (uploads.length ? groups[0] : groups[1]);
  const inTrash = params.get("tab") === "trash";

  function download() {
    const link = document.createElement("a");
    const text = exportText(sources, records, archive, window.location.origin);
    const links = savedTopics.map(t => "\n\n## " + t.name + "\n\n" + location.origin + t.href);
    link.href = URL.createObjectURL(new Blob([text, ...links], { type: "text/markdown;charset=utf-8" }));
    link.download = "Learn-Hub-我的资料.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return <div className="directory">
    <aside className="sidebar">
      <nav aria-label="个人记录">
        <h2>我的资料</h2>
        <div className="side-items">
          {groups.map(g => <Link prefetch={false} className="side-link" key={g.id} href={"/saved?tab=" + g.id} aria-current={!inTrash && group === g ? "page" : undefined}>
            <Icon name={g.icon} size={17} />{g.title}{ready && <span className="counter">{g.items.length}</span>}
          </Link>)}
          <Link prefetch={false} className="side-link" href="/guides?tab=drafts"><Icon name="layers" size={17} />内部方案草稿</Link>
          <Link prefetch={false} className="side-link" href="/saved?tab=trash" aria-current={inTrash ? "page" : undefined}>
            <Icon name="trash" size={17} />回收站{trash && <span className="counter">{trash.items.length}</span>}
          </Link>
        </div>
      </nav>
    </aside>
    <section className="directory-main">
      {inTrash ? <Trash trash={trash} /> : <>
        <div className="heading"><h1>{group.title}</h1>
          {group.id === "uploads" ? <Link prefetch={false} className="button green" href="/upload"><Icon name="upload" />上传资料</Link> :
          <button className="button" onClick={download} disabled={!starred.length && !notes.length && !archive.length && !savedTopics.length}>
            <Icon name="download" />导出收藏和笔记
          </button>}
        </div>
        <p className="description">{group.id === "uploads" ? "你发布到资料库的文件和链接。打开资料可管理自己的上传。" :
          group.id === "recent" ? "这里列出本机最近打开的原文。浏览名单对登录成员可见。" :
          group.id === "archive" ? "早期记录和已移除资料的本机草稿可随笔记一起导出。" :
          "收藏和笔记随飞书账号同步，仅自己可见。"}
          {!error && ready && Object.keys(pending).length > 0 && <span role="status"> 正在同步…</span>}
        </p>
        {!ready && group.id !== "uploads" ? <p role="status">{error ? "账号记录暂不可用。" : "正在读取账号记录…"}</p> :
          !group.items.length ? <Empty title={group.emptyTitle} icon={group.icon}>
            <p>{group.empty}</p>{group.id === "knowledge" ?
              <Link prefetch={false} className="button" href="/guides/knowledge">浏览外部知识专题</Link> :
              <Link prefetch={false} className="button" href="/">浏览资料库</Link>}
          </Empty> :
          group.id === "knowledge" ? <ul className="source-list">{savedTopics.map(t =>
            <li className="archived" key={t.id}><h3><Link prefetch={false} href={t.href}>{t.name} <Icon name="arrow"/></Link></h3></li>
          )}</ul> :
          group.id === "archive" ? <ul className="source-list">{archive.map(item =>
            <li className="archived" key={item.label}><h3>{item.label}</h3><p>{item.text}</p></li>
          )}</ul> : <ul className="source-list">{group.items.map(source =>
            <SourceRow key={source.id} source={source} topics={topics} personal={group.id} from={"?from=saved&tab=" + group.id} />
          )}</ul>}
      </>}
    </section>
  </div>;
}

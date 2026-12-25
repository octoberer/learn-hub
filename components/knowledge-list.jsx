"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { topicTree } from "../content/knowledge.js";
import { Icon } from "./icons.jsx";
import { Search } from "./solution-list.jsx";
import "./knowledge.css";

function Entry({ item, searching, current, path }) {
  const [expanded, setExpanded] = useState(() => path?.includes(item.id) ?? item.children.some(child => child.question));
  const folder = item.children.length > 0;
  const open = searching || expanded;
  return (
    <li>
      <div className="knowledge-line">
        {folder && !searching && (
          <button type="button" aria-expanded={open} aria-label={item.name + "下的专题"}
            title={(open ? "收起" : "展开") + item.name}
            onClick={() => setExpanded(!open)}>
            <Icon name="down" size={15} />
          </button>
        )}
        <Link className="knowledge-entry" href={item.href} prefetch={false}
          aria-current={item.id === current ? "page" : undefined}
          aria-label={current && folder ? "打开" + item.name : undefined}>
          <span className={folder ? "tree-folder" : "tree-file"}>
            <Icon name={folder ? "folder" : "file"} filled={folder} />
          </span>
          <strong className={item.placeholder ? "sol-muted" : undefined}>{item.name}</strong>
          {!current && <>
            <span className="tree-description">{item.placeholder ? "暂无正文" : item.question ?? item.scope}</span>
            {folder && <span className="counter">{item.children.length}</span>}
          </>}
        </Link>
      </div>
      {open && folder && (
        <Entries items={item.children} searching={searching} current={current} path={path} />
      )}
    </li>
  );
}

function Entries({ items, ...props }) {
  return <ul>{items.map((t) => <Entry key={t.id} item={t} {...props} />)}</ul>;
}

function StudyIndex({ topics, current, path }) {
  const [query, setQuery] = useState("");
  const root = topicTree(topics, query).find(t => t.id === (path[0] ?? current));
  return (
    <nav aria-label="浏览专题" className="study-index">
      <Search label="筛选专题" value={query} onChange={setQuery} />
      {root?.children.length ? (
        <Entries items={root.children} current={current} path={path} searching={!!query.trim()} />
      ) : <p role="status">没有匹配的专题。</p>}
    </nav>
  );
}

export function StudyLayout({ topics, current, path, wide, toolbar, children }) {
  const drawer = useRef(null);
  const [opened, setOpened] = useState(false);
  const index = <StudyIndex topics={topics} current={current} path={path} />;
  return (
    <>
      {!wide && <aside className="study-sidebar">{index}</aside>}
      <div className="study-view">
        <div className="study-toolbar">
          <button type="button" className="button study-menu" aria-label="打开专题导航"
            aria-haspopup="dialog" title="打开专题导航" onClick={() => {
              setOpened(true);
              drawer.current.showModal();
            }}>
            <Icon name="sidebar" size={18} />
          </button>
          {toolbar}
        </div>
        <dialog className="study-drawer" ref={drawer} aria-label="专题导航" onClose={() => setOpened(false)} onClick={e => {
          if (e.target === e.currentTarget || e.target.closest("a")) drawer.current.close();
        }}>
          <div>
            <strong>专题导航</strong>
            <button type="button" aria-label="关闭专题导航" onClick={() => drawer.current.close()}>
              <Icon name="clear" size={18} />
            </button>
          </div>
          {opened && index}
        </dialog>
        {children}
      </div>
    </>
  );
}

export function KnowledgeList({ topics }) {
  const [query, setQuery] = useState("");
  const results = topicTree(topics, query);
  return (
    <>
      <div className="sol-row">
        <h1>外部专题目录</h1>
        <Search label="搜索专题或来源" value={query} onChange={setQuery} />
      </div>
      {results.map((t) => (
        <section key={t.id} className="knowledge-tree" aria-label={t.name}>
          <Link className="knowledge-root" prefetch={false} href={t.href}>
            <Icon name="book" size={18} />
            <h2>{t.name}</h2>
            <span className="knowledge-open">
              进入专题 <Icon name="arrow" />
            </span>
          </Link>
          {t.children.length > 0 && <Entries items={t.children} searching={!!query.trim()} />}
        </section>
      ))}
      {!results.length && <p className="sol-empty">没有匹配的专题。</p>}
    </>
  );
}

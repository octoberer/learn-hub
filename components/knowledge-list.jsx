"use client";

import { useState } from "react";
import Link from "next/link";
import { topicTree } from "../content/knowledge.js";
import { Icon } from "./icons.jsx";
import { Search } from "./solution-list.jsx";
import "./knowledge.css";

function Entry({ item, searching }) {
  const [expanded, setExpanded] = useState(false);
  const open = searching || expanded;
  return (
    <li>
      <div className="knowledge-line">
        <Link className="knowledge-entry" href={item.href} prefetch={false}>
          <div>
            <strong>{item.name}</strong>
            {item.question && <p>{item.question}</p>}
          </div>
          <Icon name="arrow" />
        </Link>
        {item.children.length > 0 && !searching && (
          <button type="button" aria-expanded={open} aria-label={item.name + "下的专题"}
            onClick={() => setExpanded(!open)}>
            {item.children.length} 个专题 <Icon name="down" size={15} />
          </button>
        )}
      </div>
      {open && item.children.length > 0 && <Entries items={item.children} searching={searching} />}
    </li>
  );
}

function Entries({ items, searching }) {
  return <ul>{items.map((t) => <Entry key={t.id} item={t} searching={searching} />)}</ul>;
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
            <span className="sol-symbol">
              <Icon name="layers" size={23} />
            </span>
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

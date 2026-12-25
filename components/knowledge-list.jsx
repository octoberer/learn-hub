"use client";

import { useState } from "react";
import Link from "next/link";
import { topicTree } from "../content/knowledge.js";
import { Icon } from "./icons.jsx";
import { Search } from "./solution-list.jsx";
import "./knowledge.css";

function Entries({ items }) {
  return (
    <ul>
      {items.map((t) => (
        <li key={t.id}>
          <Link className="knowledge-entry" href={t.href} prefetch={false}>
            <div>
              <strong>{t.name}</strong>
              {t.question && <p>{t.question}</p>}
            </div>
            <Icon name="arrow" />
          </Link>
          {t.children.length > 0 && <Entries items={t.children} />}
        </li>
      ))}
    </ul>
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
            <span className="sol-symbol">
              <Icon name="layers" size={23} />
            </span>
            <h2>{t.name}</h2>
            <span className="knowledge-open">
              进入专题 <Icon name="arrow" />
            </span>
          </Link>
          {t.children.length > 0 && <Entries items={t.children} />}
        </section>
      ))}
      {!results.length && <p className="sol-empty">没有匹配的专题。</p>}
    </>
  );
}

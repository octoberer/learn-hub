"use client";

import { useState } from "react";
import Link from "next/link";
import { mowerTitle, mowerParts, mowerPath, mowerNumber } from "../content/mower.js";
import { Icon } from "./icons.jsx";
import { Search } from "./solution-list.jsx";
import "./knowledge.css";

function TopicEntry({ topic, part }) {
  return (
    <Link className="knowledge-entry" prefetch={false} href={"/guides/knowledge/" + topic.id}>
      <div>
        <div className="knowledge-label">
          {part && (
            <span>
              {mowerNumber(part)} {part.name}
            </span>
          )}
          <strong>{topic.name}</strong>
        </div>
        <p>{topic.question}</p>
        <small>
          {topic.publishers} <span>· {topic.count} 篇原文</span>
        </small>
      </div>
      <Icon name="arrow" />
    </Link>
  );
}

export function KnowledgeList({ topics }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [count, setCount] = useState(6);
  const keyword = query.toLowerCase().trim();
  const matches = (...text) => text.join(" ").toLowerCase().includes(keyword);
  const matchesParent = matches(mowerTitle, "整机入门", "母专题", "球场图");
  const matchesTopic = (t) => matches(t.name, t.group, t.question, t.keywords, t.publishers);
  const inGroup = (t) => !group || t.group === group;

  // Keep the map order and the enclosing guide even if only one child matches.
  const children = mowerParts.flatMap((part) =>
    topics.filter((t) => t.mowerPartId === part.id).map((topic) => ({ topic, part })),
  );
  const results = children.filter(
    ({ topic, part }) =>
      inGroup(topic) && (matchesParent || matches(mowerNumber(part), part.name) || matchesTopic(topic)),
  );
  const showParent = results.length > 0 || (!group && (matchesParent || mowerParts.some((p) => matches(p.name))));
  const standalone = topics.filter((t) => !t.mowerPartId && inGroup(t) && matchesTopic(t));
  const groups = new Set([...children.map(({ topic }) => topic.group), ...topics.map((t) => t.group)]);
  const total = results.length + standalone.length;

  return (
    <>
      <div className="sol-row">
        <h1>外部专题目录</h1>
        <Search
          label="搜索专题或来源"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setCount(6);
          }}
        />
      </div>
      <div className="sol-switch knowledge-filters" role="group" aria-label="按方向筛选">
        {["", ...groups].map((g) => (
          <button
            key={g}
            aria-pressed={g === group}
            onClick={() => {
              setGroup(g);
              setCount(6);
            }}
          >
            {g || "全部方向"}
          </button>
        ))}
      </div>
      {showParent && (
        <section className="knowledge-tree" aria-labelledby="mower-name">
          <Link className="knowledge-root" prefetch={false} href={mowerPath}>
            <span className="sol-symbol">
              <Icon name="layers" size={23} />
            </span>
            <div>
              <div className="knowledge-count">
                <strong>母专题</strong> · {mowerParts.length} 个问题 · {children.length} 个子专题
                {results.length < children.length && <span>（匹配 {results.length} 个）</span>}
              </div>
              <h2 id="mower-name">{mowerTitle}</h2>
            </div>
            <span className="knowledge-open">
              查看球场图 <Icon name="arrow" />
            </span>
          </Link>
          {!!results.length && (
            <ul aria-label="子专题">
              {results.slice(0, count).map(({ topic, part }) => (
                <li key={topic.id}>
                  <TopicEntry topic={topic} part={part} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {standalone.slice(0, Math.max(0, count - results.length)).map((t) => (
        <TopicEntry key={t.id} topic={t} />
      ))}
      {!showParent && !standalone.length && <p className="sol-empty">没有匹配的专题。</p>}
      {count < total && (
        <button className="button" onClick={() => setCount(count + 6)}>
          显示更多
        </button>
      )}
    </>
  );
}

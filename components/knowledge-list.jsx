"use client";

import { useState } from "react";
import Link from "next/link";
import { mowerTitle, mowerParts, mowerPath } from "../content/mower.js";
import { Icon } from "./icons.jsx";
import { Search } from "./solution-list.jsx";

export function KnowledgeList({ topics }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [count, setCount] = useState(6);
  const items = [
    ...topics,
    {
      name: mowerTitle,
      group: "整机入门",
      href: mowerPath,
      question: "从球场作业到机器构造，按问题浏览整机专题。",
      publishers: mowerParts.length + " 个问题",
      keywords: mowerParts.map((p) => p.name).join(" "),
    },
  ];
  const filtered = items.filter(
    (t) =>
      (!group || t.group === group) &&
      [t.name, t.question, t.publishers, t.group, t.keywords]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  return (
    <>
      <div className="sol-row">
        <h1>外部知识专题</h1>
        <Search
          label="搜索专题或来源"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setCount(6);
          }}
        />
      </div>
      <div className="sol-switch">
        {["", ...new Set(items.map((t) => t.group))].map((g) => (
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
      <div className="sol-rows">
        {filtered.slice(0, count).map((t) => (
          <div className="sol-item" key={t.name}>
            <Link className="sol-entry" prefetch={false} href={t.href || "/guides/knowledge/" + t.id}>
              <span className="sol-symbol">
                <Icon name="book" size={21} />
              </span>
              <span>
                <b>{t.name}</b>
                <span>{t.question}</span>
                <small>
                  {t.publishers}
                  {t.count ? " · " + t.count + " 篇原文" : ""}
                </small>
              </span>
              <Icon name="arrow" />
            </Link>
          </div>
        ))}
        {!filtered.length && <p className="sol-empty">没有匹配的专题。</p>}
      </div>
      {count < filtered.length && (
        <button className="button" onClick={() => setCount(count + 6)}>
          显示更多
        </button>
      )}
    </>
  );
}

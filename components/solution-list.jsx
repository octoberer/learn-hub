"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icons.jsx";
import { PublishButton } from "./solution-publish.jsx";
import { useLibrary } from "./frame.jsx";
import { publishDraft } from "../lib/solution-client.js";

export function Search({ value, onChange, label }) {
  return (
    <label className="sol-search">
      <Icon name="search" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
      />
    </label>
  );
}

export function SolutionList({ rows, draft }) {
  const { accountId } = useLibrary();
  const [term, setTerm] = useState("");
  const [count, setCount] = useState(12);
  const slot = draft ? "draft" : "live";
  const matches = rows.filter(
    (r) =>
      r.slot === slot &&
      [r.title, r.author, r.summary, r.headings].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
  );
  const drafts = rows.filter((r) => r.slot === "draft").length;
  return (
    <>
      <div className="sol-row">
        <h1>方案库</h1>
        <div className="sol-actions">
          <Link prefetch={false} href="/guides/new?import=1" className="button">
            <Icon name="upload" />
            导入文件
          </Link>
          <Link prefetch={false} href="/guides/new" className="button green">
            <Icon name="plus" />
            新建方案
          </Link>
        </div>
      </div>
      <div className="sol-rows">
        <div className="sol-row sol-filters">
          <div className="sol-switch">
            <Link href="/guides?tab=team" prefetch={false} aria-current={!draft ? "page" : undefined}>
              团队方案 <span className="counter">{rows.length - drafts}</span>
            </Link>
            <Link href="/guides?tab=drafts" prefetch={false} aria-current={draft ? "page" : undefined}>
              我的草稿 <span className="counter">{drafts}</span>
            </Link>
          </div>
          <Search label="搜索方案、章节、简介或作者" value={term} onChange={setTerm} />
        </div>
        {matches.slice(0, count).map((r) => {
          const url = "/guides/" + r.id;
          return (
            <div className="sol-item" key={r.id}>
              <Link className="sol-entry" href={draft ? url + "/edit" : url} prefetch={false}>
                <span className="sol-symbol">
                  <Icon name="file" size={18} />
                </span>
                <span>
                  <b>{r.title || "未命名方案"}</b>
                  {r.summary && <span>{r.summary}</span>}
                  <small>
                    {r.author} · {r.count} 章 · {r.updated.slice(0, 10)} 更新{draft ? " · 仅自己可见" : ""}
                  </small>
                </span>
              </Link>
              {r.mine && (
                <div className="sol-actions">
                  <Link className="button" href={url + "/edit"} prefetch={false}>
                    <Icon name="edit" />
                    {draft ? "继续编辑" : "编辑"}
                  </Link>
                  {draft && (
                    <PublishButton
                      title={r.title}
                      count={r.count}
                      hasLive={r.hasLive}
                      onPublish={async (title) => {
                        await publishDraft(r, accountId, title);
                        window.location.assign(url);
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!matches.length && (
          <div className="sol-empty">
            <Icon name={term ? "search" : draft ? "edit" : "layers"} size={30} />
            <h2>{term ? "没有匹配的方案" : draft ? "还没有草稿" : "还没有发布的方案"}</h2>
            <p>
              {term
                ? "换个关键词试试。"
                : draft
                  ? "保存草稿后，你可以在这里继续编辑或发布到团队。"
                  : "新建空白方案，或导入已有文档。草稿仅自己可见，发布后团队可阅读。"}
            </p>
          </div>
        )}
      </div>
      {count < matches.length && (
        <button className="button" onClick={() => setCount(count + 12)}>
          显示更多
        </button>
      )}
    </>
  );
}

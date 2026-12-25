"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icons.jsx";
import { PublishLink } from "./solution-link.jsx";
import { productNames } from "../lib/solutions.js";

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
  const [term, setTerm] = useState("");
  const [count, setCount] = useState(12);
  const slot = draft ? "draft" : "live";
  const matches = rows.filter(
    (r) =>
      r.slot === slot &&
      [r.title, r.author, r.summary, r.headings, r.url, productNames(r.products)].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
  );
  const drafts = rows.filter((r) => r.slot === "draft").length;
  return (
    <>
      <div className="sol-row">
        <h1>方案库</h1>
        <div className="sol-actions">
          <Link prefetch={false} href="/guides/new" className="button green">
            <Icon name="plus" />
            登记方案链接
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
          <Search label="搜索方案、业务问题、产品或登记人" value={term} onChange={setTerm} />
        </div>
        {matches.slice(0, count).map((r) => {
          const url = "/guides/" + r.id;
          const external = !draft && r.url;
          const Entry = external ? "a" : Link;
          const attrs = external ? { href: r.url, target: "_blank", rel: "noopener noreferrer" }
            : { href: draft ? url + "/edit" : url, prefetch: false };
          return (
            <div className="sol-item" key={r.id}>
              <Entry className="sol-entry" {...attrs}>
                <span className="sol-symbol">
                  <Icon name={r.url ? "chain" : "file"} size={18} />
                </span>
                <span>
                  <b>{r.title || "未命名方案"} {external && <Icon name="open" size={14} />}</b>
                  {r.summary && <span>{r.summary}</span>}
                  <small>
                    {r.url ? new URL(r.url).hostname : "旧版只读 · " + r.count + " 章"}
                    {r.products?.length > 0 && " · " + productNames(r.products)} · {r.author} · {r.updated.slice(0, 10)} 更新{draft ? " · 仅自己可见" : ""}
                  </small>
                </span>
              </Entry>
              {r.url && <div className="sol-actions">
                {!draft && <Link className="button" href={url} prefetch={false}>方案信息</Link>}
                {r.mine && <Link className="button" href={url + "/edit"} prefetch={false}>
                  <Icon name="edit" />{draft ? (r.title && r.summary ? "继续编辑" : "补全后发布") : "编辑信息"}
                </Link>}
                {draft && r.title && r.summary && <PublishLink entry={r} />}
              </div>}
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
                  : "登记飞书或其他平台的文档链接，发布后团队成员就能在这里找到方案。"}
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

"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "./icons.jsx";
import { useLibrary } from "./frame.jsx";

export function Bookmark({ slug, section }) {
  const { records, ready, update } = useLibrary();
  const id = "guide-" + slug;
  const saved = !!records[id]?.saved;
  const label = section ? (saved ? "取消收藏" : "收藏") + section : saved ? "已收藏" : "收藏专题";
  return (
    <button className="button" title={label} aria-label={label} aria-pressed={saved} disabled={!ready} onClick={() => update(id, { saved: !saved })}>
      <Icon name="star" filled={saved} />
      {!section && <span>{label}</span>}
    </button>
  );
}

export function GuideTabs() {
  const path = usePathname();
  const tab = useSearchParams().get("tab");
  const external =
    (path === "/guides" && tab !== "team" && tab !== "drafts") ||
    path.startsWith("/guides/knowledge") ||
    path === "/guides/mower";
  return (
    <div className="guide-navigation">
      <nav className="sol-tabs" aria-label="专题栏目">
        <Link href="/guides" prefetch={false} aria-current={external ? "page" : undefined}>
          <Icon name="globe" />
          外部知识专题
        </Link>
        <Link href="/guides?tab=team" prefetch={false} aria-current={!external ? "page" : undefined}>
          <Icon name="business" />
          内部解决方案
        </Link>
      </nav>
      {external && !path.startsWith("/guides/knowledge") && (
        <Link className="button guide-directory" href="/guides/knowledge" prefetch={false} title="外部专题目录" aria-label="外部专题目录">
          <Icon name="list" /> <span>外部专题目录</span>
        </Link>
      )}
    </div>
  );
}

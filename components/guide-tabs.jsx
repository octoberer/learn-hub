"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "./icons.jsx";
import { useLibrary } from "./frame.jsx";

export function Bookmark({ slug }) {
  const { records, ready, update } = useLibrary();
  const id = "guide-" + slug;
  const saved = !!records[id]?.saved;
  return (
    <button className="button" aria-pressed={saved} disabled={!ready} onClick={() => update(id, { saved: !saved })}>
      <Icon name="star" filled={saved} />
      {saved ? "已收藏" : "收藏专题"}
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
  );
}

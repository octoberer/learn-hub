"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { knowledgeBookmarks } from "../content/knowledge.js";
import { legacyPath } from "../lib/paths.js";
import { personalSync } from "../lib/personal-sync.js";
import { Icon, Mark } from "./icons.jsx";
import { SiteVisit, useActivity } from "./activity.jsx";

const LibraryContext = createContext(null);
export const useLibrary = () => useContext(LibraryContext);

function Header({ account, count, admin }) {
  const path = usePathname();
  const personal = path === "/saved";
  const overview = path === "/overview";
  const guide = path === "/guides" || path.startsWith("/guides/");
  const menu = useRef(null);
  useEffect(() => {
    function dismiss(event) {
      if (event.key === "Escape" || !menu.current.contains(event.target)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, []);
  return <header className="mast">
    <div className="mast-inner">
      <div className="mast-row">
        <Link prefetch={false} className="identity" href="/"><Mark /><b>Learn Hub</b><span className="slash">/</span><span>割草机器人</span></Link>
        <span className="visibility-note" title="登录成员可查看每份资料的浏览者和评价内容，管理员可按人查看使用情况。">
          <Icon name="eye" size={15} />浏览与评价实名可见
        </span>
        <details className="profile" ref={menu}>
          <summary aria-label={"账号菜单，" + account.name}>
            <span className="avatar">{Array.from(account.name)[0].toUpperCase()}</span>
            <span className="profile-name">{account.name}</span><Icon name="down" size={13} />
          </summary>
          <div className="popover">
            <div><strong>{account.name}</strong><small>{admin ? "管理员" : "飞书账号"}</small></div>
            <div><small>登录成员可查看每份资料的浏览者和评价。管理员可按人查看使用情况。收藏与笔记仅自己可见。</small></div>
            <form action="/auth/logout" method="post"><button><Icon name="logout" />退出登录</button></form>
          </div>
        </details>
      </div>
      <nav className="tabs" aria-label="主导航">
        <Link prefetch={false} href="/" aria-current={!personal && !overview && !guide ? "page" : undefined}><Icon name="book" size={17} />资料库</Link>
        <Link prefetch={false} href="/guides" aria-current={guide ? "page" : undefined}><Icon name="layers" size={17} />专题</Link>
        <Link prefetch={false} href="/saved" aria-current={personal ? "page" : undefined}><Icon name="star" size={17} />我的资料{count > 0 && <span className="counter">{count}</span>}</Link>
        {admin && <Link href="/overview" prefetch={false} aria-current={overview ? "page" : undefined}><Icon name="chart" size={17} />使用概览</Link>}
      </nav>
    </div>
  </header>;
}

export function LibraryFrame({ account, children, admin }) {
  const activity = useActivity(account.id);
  const router = useRouter();
  const client = useRef(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const [state, setState] = useState({
    records: {}, archive: [], ready: false, conflicts: {}, pending: {}, error: "", localWarning: "",
  });
  const { records, error, localWarning, conflicts } = state;
  const conflict = Object.keys(conflicts)[0];

  useEffect(() => {
    const follow = () => {
      const path = legacyPath(location.hash);
      if (path) router.replace(path);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [router]);

  useEffect(() => {
    const store = personalSync(account.id, setState);
    client.current = store;
    return () => store.close();
  }, [account.id]);

  useEffect(() => {
    if (pathname === previousPath.current) return;
    // History navigation can unmount a focused note without firing blur.
    if (previousPath.current.startsWith("/sources/")) client.current?.flush();
    if (pathname === "/saved" || pathname.startsWith("/sources/")) client.current?.recheck();
    previousPath.current = pathname;
  }, [pathname]);

  const actions = {
    update: (id, changes) => client.current?.update(id, changes),
    resolve: (id, keep) => client.current?.resolve(id, keep),
    flush: () => client.current?.flush(),
    reload: () => client.current?.reload(),
  };
  const count = Object.entries(records).filter(([id, item]) =>
    (item.saved || item.note?.trim()) && (!id.startsWith("guide-") || knowledgeBookmarks.some(t => t.id === id)),
  ).length;
  return <LibraryContext.Provider value={{ ...state, ...actions, ...activity, accountId: account.id }}>
    <a className="skip" href="#main">跳到正文</a>
    <Header account={account} count={count} admin={admin} />
    {!pathname.startsWith("/sources/") && pathname !== "/overview" && <SiteVisit track={activity.track} />}
    <main id="main" className="container">
      {error && <p className="warning" role="alert">{error} <button className="text-action" onClick={actions.reload}>重试同步</button></p>}
      {localWarning && <p className="warning" role="alert">{localWarning}</p>}
      {conflict && <p className="warning" role="alert">同一份笔记有不同版本，已保留你的草稿。
        <Link prefetch={false} href={"/sources/" + conflict + "#note"}>对比并选择版本</Link></p>}
      {children}
    </main>
  </LibraryContext.Provider>;
}

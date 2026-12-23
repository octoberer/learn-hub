"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { legacyPath } from "../lib/paths.js";
import { recordKey, previousKey, readRecords, previousNotes } from "../lib/records.js";
import { Icon, Mark } from "./icons.jsx";

const LibraryContext = createContext(null);
export const useLibrary = () => useContext(LibraryContext);

function Header({ account, count }) {
  const personal = usePathname() === "/saved";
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
        <Link className="identity" href="/"><Mark /><b>Learn Hub</b><span className="slash">/</span><span>割草机器人</span></Link>
        <details className="profile" ref={menu}>
          <summary aria-label={"账号菜单，" + account.name}>
            <span className="avatar">{Array.from(account.name)[0].toUpperCase()}</span>
            <span className="profile-name">{account.name}</span><Icon name="down" size={13} />
          </summary>
          <div className="popover">
            <div><strong>{account.name}</strong><small>飞书账号</small></div>
            <form action="/auth/logout" method="post"><button><Icon name="logout" />退出登录</button></form>
          </div>
        </details>
      </div>
      <nav className="tabs" aria-label="主导航">
        <Link href="/" aria-current={!personal ? "page" : undefined}><Icon name="book" size={17} />资料库</Link>
        <Link href="/saved" aria-current={personal ? "page" : undefined}><Icon name="star" size={17} />我的资料{count > 0 && <span className="counter">{count}</span>}</Link>
      </nav>
    </div>
  </header>;
}

export function LibraryFrame({ account, children }) {
  const router = useRouter();
  const key = recordKey(account.id);
  const [records, setRecords] = useState({});
  const [archive, setArchive] = useState([]);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  const snapshot = useRef({});
  const writable = useRef(false);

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
    const load = () => {
      try {
        snapshot.current = readRecords(localStorage.getItem(key));
        setRecords(snapshot.current);
        writable.current = true;
      } catch {
        writable.current = false;
        setWarning("本机记录无法读取，改动只能暂存在当前页面。请在离开前导出。");
      }
    };
    load();
    try {
      setArchive(previousNotes(localStorage.getItem(previousKey(account.id))));
    } catch {
      if (writable.current) setWarning("部分早期笔记无法读取，原记录已保留。");
    }
    setReady(true);
    const sync = event => { if (event.key === key || event.key === null) load(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, account.id]);

  function update(id, changes) {
    const next = { ...snapshot.current, [id]: { ...snapshot.current[id], ...changes } };
    snapshot.current = next;
    setRecords(next);
    if (!writable.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      writable.current = false;
      setWarning("浏览器无法保存记录，改动只能暂存在当前页面。请在离开前导出。");
    }
  }

  const count = Object.values(records).filter(item => item.saved || item.note?.trim()).length;
  return <LibraryContext.Provider value={{ records, archive, ready, warning, update }}>
    <a className="skip" href="#main">跳到正文</a>
    <Header account={account} count={count} />
    <main id="main" className="container">
      {warning && <p className="warning" role="alert">{warning}</p>}
      {children}
    </main>
  </LibraryContext.Provider>;
}

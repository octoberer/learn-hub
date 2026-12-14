import Link from "next/link";

const tabs = [["/", "世界地图"], ["/quests", "关卡手册"], ["/log", "航行日志"]];

export function Topbar({ account, pathname = "/", xp = 0 }) {
  const selected = pathname.startsWith("/quests") ? "/quests" : pathname;
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" href="/" aria-label="系统群岛控制台">
          <span className="emblem" aria-hidden="true"><i /></span>
          <span>系统群岛<small>SYSTEMS ARCHIPELAGO</small></span>
        </Link>
        {account && <>
          <nav className="tabs" aria-label="主要导航">
            {tabs.map(([href, label]) => <Link key={href} href={href}
              aria-current={href === selected ? "page" : undefined}>{label}</Link>)}
          </nav>
          <div className="top-controls">
            <div className="top-stat"><span className="spark" aria-hidden="true">✦</span><strong>{xp}</strong> XP</div>
            <form className="account" action="/auth/logout" method="post">
              <span title={account.name}>{account.name}</span>
              <button type="submit">退出</button>
            </form>
          </div>
        </>}
      </div>
    </header>
  );
}

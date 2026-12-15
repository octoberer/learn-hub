"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Topbar } from "./topbar.jsx";
import { legacyPath, safeReturnPath } from "../lib/paths.js";

const errors = {
  invalid_state: "登录已过期或由另一页面发起。请在此页面重新登录。",
  denied: "飞书授权未完成，可以重新登录。",
  credentials: "飞书未接受应用凭证。请核对服务端配置的 App ID 和 App Secret。",
  app_access: "当前账号无法使用该飞书应用。请检查应用版本和可用范围。",
  callback: "飞书回调地址不匹配。请核对开放平台安全设置和站点地址。",
  profile: "未能获取飞书身份，请核对应用的用户基本信息权限。",
  provider: "飞书登录暂时未完成，请重新登录。",
};

export function Login({ session }) {
  const pathname = usePathname();
  const query = useSearchParams();
  const [oldPath, setOldPath] = useState(null);
  const loginError = query.get("login_error");

  useEffect(() => {
    const update = () => setOldPath(legacyPath(window.location.hash));
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const target = new URL("/auth/feishu", session.origin);
  target.searchParams.set("route", safeReturnPath(oldPath ?? pathname));
  const missing = session.hosted
    ? "请在 Vercel 项目中配置飞书 App ID、App Secret 和 HTTPS 站点地址，再重新部署。"
    : "请先在项目的 .env 填写飞书 App ID 和 App Secret，再重启本地服务。";
  const message = Object.hasOwn(errors, loginError) ? errors[loginError]
    : session.configured ? "使用飞书账号进入知识全景、项目地图和航行日志。" : missing;

  return <>
    <Topbar />
    <main className="shell">
      <div className="login-shell">
        <section className="panel login-card" aria-labelledby="login-title">
          <div className="login-mark" aria-hidden="true"><span className="emblem"><i /></span></div>
          <h1 id="login-title">登录系统群岛</h1>
          <p className="muted" role="status">{message}</p>
          {session.configured && <a className="button primary" href={target.href}>使用飞书登录</a>}
        </section>
      </div>
    </main>
  </>;
}

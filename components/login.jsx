"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Mark, Icon } from "./icons.jsx";
import { legacyPath, safeReturnPath } from "../lib/paths.js";
import { isWeek } from "../lib/weeks.js";
import { assignmentPath, readCase } from "../lib/assignment.js";
import { mowerHref, mowerPart, mowerPath } from "../content/mower.js";

const errors = {
  invalid_state: "登录已过期或由另一页面发起。请在此页面重新登录。",
  denied: "飞书授权未完成。若提示拒绝访问，请确认当前企业身份，并请管理员核对「飞书登录」的应用可用范围。",
  credentials: "飞书未接受应用凭证。请核对服务端配置的 App ID 和 App Secret。",
  app_access: "当前账号无法使用该飞书应用。请切换至公司账号，或请管理员检查「飞书登录」的可用范围和禁用名单。",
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
  const week = query.get("week");
  const archive = (pathname === "/recent" || pathname === "/community") && isWeek(week);
  const route = pathname === "/saved" && query.get("tab") === "trash" ? "/saved?tab=trash" :
    pathname === "/guides" && query.get("tab") === "drafts" ? "/guides?tab=drafts" :
    pathname === "/guides" && query.get("tab") === "team" ? "/guides?tab=team" :
    (pathname === assignmentPath || pathname === "/guides") && readCase(query.get("case")) ? assignmentPath + "?case=" + query.get("case") :
    pathname === "/saved" && query.get("tab") === "knowledge" ? "/saved?tab=knowledge" :
    pathname === "/guides/new" && query.get("import") === "1" ? "/guides/new?import=1" :
    pathname === mowerPath ? mowerHref(mowerPart(query.get("part"))) :
    archive ? pathname + "?week=" + week : pathname;
  target.searchParams.set("route", safeReturnPath(oldPath ?? route));
  const missing = session.hosted
    ? "请在 Vercel 项目中配置飞书 App ID、App Secret 和 HTTPS 站点地址，再重新部署。"
    : "请先在项目的 .env 填写飞书 App ID 和 App Secret，再重启本地服务。";
  const message = Object.hasOwn(errors, loginError) ? errors[loginError]
    : session.configured ? "" : missing;

  return <main className="login">
    <Mark size={50} />
    <h1>登录 Learn Hub</h1>
    <section className="login-card">
      <h2>割草机器人研发资料库</h2>
      <p>按业务领域、专业技术、基础学科和技术探索查找或分享资料。</p>
      {message && <p className="login-error" role="alert">{message}</p>}
      {session.configured && <a className="button green" href={target.href}>使用飞书登录<Icon name="arrow" /></a>}
    </section>
    <p className="login-foot">若飞书提示无权访问，请切换至公司账号，并请管理员确认你在应用可用范围内。</p>
  </main>;
}

"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sourcePath } from "../lib/library.js";
import { verdicts } from "../lib/quality.js";
import { Icon } from "./icons.jsx";

const periods = [[7, "近 7 天"], [30, "近 30 天"], [0, "全部"]];
const dateTime = at => new Date(at + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ");

function counts(items) {
  const seen = new Set();
  let views = 0, opens = 0, ratings = 0, uploads = 0;
  for (const item of items) {
    if (item.views || item.opens) seen.add(item.id);
    views += item.views;
    opens += item.opens;
    if (item.rating) ratings++;
    if (item.uploaded) uploads++;
  }
  return [seen.size, views, opens, ratings, uploads];
}

const labels = ["浏览资料", "详情浏览", "原文点击", "评价", "上传"];
const units = ["份", "次", "次", "条", "份"];

function Member({ person, period }) {
  const { name, items, at } = person;
  return <details className="member">
    <summary className="member-grid">
      <span className="member-name"><Icon name="down" size={14} />
        <span className="avatar">{Array.from(name)[0]}</span><strong>{name}</strong>
      </span>
      {counts(items).map((n, i) => <span key={i} className="member-value">
        <small>{labels[i]}</small>{n}
      </span>)}
      <span className="member-time">{at ? dateTime(at) : "暂无活动"}</span>
    </summary>
    <div className="member-items">
      {!items.length && <p>{at ? "访问过资料库，暂无资料互动。" : "这段时间没有使用记录。"}</p>}
      {items.map(({ id, title, views, opens, at, rating, uploaded }) => <div key={id}>
        <div>
          <Link prefetch={false} href={sourcePath(id) + "?from=overview&days=" + (period || "all")}>{title}</Link>
          <div className="item-stats">
            {views > 0 && <span>详情浏览 {views} 次</span>}
            {opens > 0 && <span>原文点击 {opens} 次</span>}
            {uploaded && <span>上传了这份资料</span>}
            {rating && <><span className="verdict" data-choice={rating.verdict}>
              {verdicts.find(v => v.id === rating.verdict)?.label ?? "文字评价"}
            </span>{rating.reasons.join(" · ")}</>}
          </div>
        </div>
        <span className="member-time">{dateTime(at)}</span>
      </div>)}
    </div>
  </details>;
}

export function Overview({ people, period }) {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  const [query, setQuery] = useState("");
  const all = counts(people.flatMap(p => p.items));
  const matches = people.map((person, index) => ({ person, index }))
    .filter(({ person }) => person.name.toLowerCase().includes(query.trim().toLowerCase()));

  return <section className="overview">
    <div className="heading">
      <div className="title-line"><h1>使用概览</h1><span className="admin-label">仅管理员可见</span></div>
      <nav className="periods" aria-label="统计时段">
        {periods.map(([value, label]) => <Link prefetch={false} key={value}
          aria-current={period === value ? "page" : undefined}
          href={value === 7 ? "/overview" : "/overview?days=" + (value || "all")}>{label}</Link>)}
      </nav>
    </div>
    <div className="usage-stats">
      <div><span>活跃成员</span><strong>{people.filter(p => p.at).length}</strong> 人</div>
      {all.map((value, i) => <div key={i}><span>{labels[i]}</span><strong>{value}</strong> {units[i]}</div>)}
    </div>
    <div className="members">
      <div className="members-heading">
        <h2>成员使用情况 <span className="counter">{matches.length}</span></h2>
        <label className="lookup"><Icon name="search" />
          <input type="search" placeholder="搜索姓名" aria-label="搜索姓名" value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
        <button className="button" disabled={refreshing} onClick={() => start(() => router.refresh())}>
          {refreshing ? "刷新中…" : "刷新"}
        </button>
      </div>
      <div className="member-grid member-labels" aria-hidden="true">
        <span>成员</span>{labels.map(label => <span key={label}>{label}</span>)}<span>最近活动 · 北京时间</span>
      </div>
      <div key={period}>
        {matches.map(({ person, index }) => <Member key={index + person.name} person={person} period={period} />)}
        {!matches.length && <p className="usage-empty">{people.length ? "没有找到匹配的成员。" : "暂无记录。成员访问资料库后会出现在这里。"}</p>}
      </div>
    </div>
    <div className="usage-help">
      <p>展开姓名查看具体资料。成员列表仅包含有使用记录的账号，活跃成员按所选时段内的访问、评价或上传计算。</p>
      <p>浏览资料按资料去重。详情浏览统计打开详情的次数，原文点击包含下载操作。10 秒内的相同操作计一次，点击不代表读完。</p>
      <p>评价和上传仅计当前保留的记录，修改评价后按最近提交时间计算。浏览数据从此功能上线后开始记录。</p>
    </div>
  </section>;
}

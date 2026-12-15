"use client";

import Link from "next/link";
import { fleetMinutes, fleetPath, fleetStages, fleetStatus, numberOf } from "../../lib/fleet.js";
import { useGame } from "../game-frame.jsx";
import s from "./fleet.module.css";

function ProgressBar({ count }) {
  return <div className={s.progress}>
    <span>已学 {count} / {fleetStages.length} 章</span>
    <progress value={count} max={fleetStages.length} aria-label="Fleet 已学章节" />
  </div>;
}

export function FleetCard({ compact = false }) {
  const { progress } = useGame();
  const { count, next } = fleetStatus(progress);
  return <Link className={s.card} data-compact={compact} href="/fleet">
    <svg viewBox="0 0 56 52" width="54" height="52" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 12H39Q49 12 49 23T39 34H18Q9 34 9 43" strokeDasharray="4 4"/>
      <circle cx="8" cy="12" r="6" fill="#213935"/><circle cx="48" cy="23" r="5" fill="#213935"/>
      <path d="M9 47V27L22 32L9 37" strokeLinejoin="round" fill="currentColor"/>
    </svg>
    <div><span className={s.label}>系统学习路径</span><h2>Fleet 多机调度</h2>
      <p>{count && next ? "接着学 · " + next.question : "两台车、四块地，怎样在球场开放前完成作业？"}</p></div>
    <ProgressBar count={count}/><strong>{count === fleetStages.length ? "回顾路径" : "查看路径"} →</strong>
  </Link>;
}

const groups = [
  { title: "从地块到分工", start: 0, end: 3, caption: "先算清每台车需要多少时间。" },
  { title: "从分工到现场", start: 3, end: 6, caption: "弄清谁在执行，谁能确认结果。" },
  { title: "从结果到设计", start: 6, end: 8, caption: "改变条件，用反例检验方案。" },
];

export function PathOverview({ illustration, children }) {
  const { progress, ready } = useGame();
  const { completed, count, next } = fleetStatus(progress);
  return <div className={s.root}>
    <header className={s.hero}>
      <div className={s.pitch}>
        <span className={s.label}>智能割草机器人　/　系统学习路径</span>
        <h1>Fleet 多机调度</h1>
        <p>06:00 开工，06:40 开场。两台车要割完四块高草区。<br/>从圈定第一块地开始，逐步设计一套能应对断联和换车的调度系统。</p>
        <div className={s.actions}>
          <Link className="button primary" href={fleetPath(next ?? fleetStages[0])}>
            {!next ? "重新阅读" : count ? "继续学习" : "开始学习"} · {numberOf(next ?? fleetStages[0])} →</Link>
          <ProgressBar count={count}/>
        </div>
      </div>
      <figure>{illustration}<figcaption>教学示意 · 数字为预计割草时间，未含跨区转场</figcaption></figure>
    </header>
    <div className={s.pathTitle}><h2>学习路线</h2><span>{fleetStages.length} 章 · 预计 {fleetMinutes} 分钟 · 可自由选读</span></div>
    {ready && !next && <p className={s.complete}>八章都已学完。<Link href="/log">在航行日志回看你的判断 →</Link></p>}
    <div className={s.groups}>{groups.map((group, i) => <section key={group.title} className={s.group}>
      <div><span className={s.label}>第{["一","二","三"][i]}段</span><h3>{group.title}</h3><p>{group.caption}</p></div>
      <ol>{fleetStages.slice(group.start, group.end).map(stage =>
        <li key={stage.id}><Link className={s.stageLink} href={fleetPath(stage)} data-current={stage === next} data-done={completed(stage)}>
          <span className={s.number}>{completed(stage) ? "✓" : numberOf(stage)}</span>
          <div><span>{stage.title}</span><h3>{stage.question}</h3><p>{stage.goal}</p></div>
          <div className={s.time}>{completed(stage) ? "已学完" : stage.minutes + " 分钟"}<span>→</span></div>
        </Link></li>)}</ol>
    </section>)}</div>
    {children}
    <footer className={s.bottom}><p>案例数字和跨端约定均为教学假设。各章可自行标记进度，笔记按飞书账号保存在当前浏览器。</p>
      <Link href="/atlas">打开知识全景 →</Link></footer>
  </div>;
}

export function ChapterNav({ id }) {
  const { progress } = useGame();
  const { count, completed } = fleetStatus(progress);
  return <nav aria-label="Fleet 章节" className={s.chapterNav}>
    <Link href="/fleet" className={s.back}>← Fleet 多机调度</Link>
    <ProgressBar count={count}/>
    <div className={s.chapterLinks}>{fleetStages.map(stage =>
      <Link key={stage.id} href={fleetPath(stage)} aria-current={stage.id===id ? "page" : undefined}>
        <span>{numberOf(stage)}</span>{stage.title}{completed(stage) && <small aria-label="已学完">✓</small>}
      </Link>)}</div>
  </nav>;
}

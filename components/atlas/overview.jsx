import Link from "next/link";
import { atlasPath, routes, topics, sections, labs } from "../../lib/atlas.js";
import { FleetCard } from "../fleet/path.jsx";
import { Course } from "./course.jsx";
import s from "./atlas.module.css";

export function AtlasPreview() {
  return <Link className={s.preview} href="/atlas">
    <div className={s.landscape}><Course /></div>
    <div className={s.previewText}>
      <span className={s.kicker}>知识全景</span>
      <h2>智能割草机器人</h2>
      <p>从球场养护到多机调度，探索 {topics.length} 个研发专题和 {labs.length} 个互动推演。</p>
      <strong>打开全景图 →</strong>
    </div>
  </Link>;
}

function LabMark({ type }) {
  return <svg aria-hidden="true" viewBox="0 0 64 54" width="64" height="54" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    {type === "dispatch" ? <>
      <rect x="3" y="7" width="20" height="12" rx="3" fill="currentColor" opacity=".75"/>
      <rect x="27" y="7" width="30" height="12" rx="3"/>
      <rect x="3" y="29" width="30" height="12" rx="3"/>
      <rect x="37" y="29" width="20" height="12" rx="3" fill="currentColor" opacity=".75"/>
      <path strokeDasharray="2 4" d="M61 2v47"/>
    </> : <>
      <path d="M5 11h24m13 0h17M5 27h24m13 0h17M5 43h54" opacity=".65"/>
      <path d="M31 5l-3 12h9l-4 14" strokeDasharray="3 3"/>
      <circle cx="12" cy="11" r="4" fill="currentColor"/><circle cx="19" cy="27" r="4" fill="currentColor"/>
      <circle cx="46" cy="43" r="5" fill="currentColor"/>
    </>}
  </svg>;
}

export function AtlasOverview() {
  return <div className={s.atlas}>
    <header className={s.cover}>
      <div className={s.landscape}><Course /></div>
      <div className={s.coverText}>
        <div className={s.kicker}>智能割草机器人　/　研发知识全景</div>
        <h1>从一片高草区出发</h1>
        <p>高尔夫球场怎样用更少的人力按时割完草？<br/>选一个感兴趣的问题，看看背后的技术原理。</p>
        <nav className={s.quick} aria-label="全景图工具">
          {sections.map((section) => <Link key={section.slug} href={atlasPath(section.slug)}>
            {section.title} <span>{section.count} {section.unit}</span> →</Link>)}
        </nav>
      </div>
    </header>
    <FleetCard compact />
    <section>
      <h2 className={s.blockTitle}>按业务场景探索 <small>{topics.length} 个专题</small></h2>
      <div className={s.tracks}>{routes.map((route) =>
        <section className={s.track} key={route.id} data-track={route.id}>
          <header><span className={s.kicker}>{route.label}</span>
            <h3>{route.title}</h3><p>{route.summary}</p></header>
          <ol>{route.topics.map((topic) => <li key={topic.slug}>
            <Link href={atlasPath(topic.slug)}>
              <strong>{topic.title}{topic.exploratory && <em>探索中</em>}</strong>
              <span>{topic.question}</span>
            </Link>
          </li>)}</ol>
        </section>
      )}</div>
    </section>
    <section>
      <h2 className={s.blockTitle}>互动推演 <small>教学情境 · 数据为假设值</small></h2>
      <div className={s.two}>{labs.map((lab) => <Link className={s.labLink} key={lab.slug} href={atlasPath(lab.slug)}>
        <LabMark type={lab.slug} /><div><strong>{lab.title}</strong><p>{lab.summary}</p></div>
        <span aria-hidden="true">→</span>
      </Link>)}</div>
    </section>
    <footer className={s.foot}><p>产品现状以团队描述为准。避障与视觉属于后续探索，外部案例供比较学习。</p>
      <a href="/api/atlas-pdf" download>下载初版图册 · 2026.12 PDF ↓</a></footer>
  </div>;
}

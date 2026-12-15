import Link from "next/link";
import { atlasPath, findEntry, foundations, guides, labs, relatedLabs, roles, sections, sources, topics, trackFor } from "../../lib/atlas.js";
import { lessons } from "../../content/fleet.js";
import { fleetPath, fleetStages } from "../../lib/fleet.js";
import { Dispatch, Offline } from "./labs.jsx";
import s from "./atlas.module.css";

export function AtlasNav({ entry }) {
  return <nav aria-label="知识全景导航" className={s.nav}>
    <Link href="/atlas">← 知识全景</Link>
    {[...labs, ...sections].map(({ slug, label, title }) =>
      <Link key={slug} href={atlasPath(slug)} aria-current={slug === entry.slug ? "page" : undefined}>{label ?? title}</Link>)}
  </nav>;
}

function ReadNext({ slug, label }) {
  const entry = findEntry(slug);
  return <Link className={s.next} href={atlasPath(slug)}>
    <span>{label ?? entry.title}</span><strong>{entry.question ?? entry.title} →</strong>
  </Link>;
}

function External({ id }) {
  const { url, title } = sources[id];
  return <a href={url} target="_blank" rel="noopener noreferrer">{title} <span aria-hidden="true">↗</span></a>;
}

export function Topic({ topic }) {
  const route = trackFor(topic);
  const next = route.topics[route.topics.indexOf(topic) + 1];
  const cases = relatedLabs(topic);
  return <div className={s.reading} data-track={route.id}>
    <article className={s.article}>
      <div className={s.kicker}>{route.label}　/　{topic.title}{topic.exploratory && "　·　未来探索"}</div>
      <h1>{topic.question}</h1>
      <p className={s.lead}>{topic.scenario}</p>
      <section><h2>先理解{topic.concept}</h2><p>{topic.first}</p></section>
      <section><h2>再深入一步</h2><p>{topic.deeper}</p></section>
      <section className={s.sources}>
        <h2>带着问题读原文</h2><p>{topic.reading}</p>
        <div>{topic.sources.map((id) => <External key={id} id={id} />)}</div>
      </section>
      <div className={s.links}>
        {next && next.slug !== topic.related && <ReadNext slug={next.slug} label={"继续探索 · " + next.title} />}
        <ReadNext slug={topic.related} label={"关联阅读 · " + topic.connection} />
      </div>
    </article>
    <aside className={s.side}>
      <div className={s.panel}>
        <h2>{route.title}</h2>
        {route.topics.map((item) => <Link key={item.slug} href={atlasPath(item.slug)}
          aria-current={topic === item ? "page" : undefined}>{item.title}</Link>)}
      </div>
      {fleetStages.filter((stage) => stage.topic === topic.slug).map((stage) =>
        <Link key={stage.id} className={s.next} href={fleetPath(stage)}>
          <span>Fleet 多机调度 · {stage.title}</span><strong>{stage.question} →</strong>
        </Link>)}
      {cases.map((lab) => <ReadNext key={lab.slug} slug={lab.slug} label={"互动推演 · " + lab.label} />)}
      {topic.slug === "computing" && <Link className={s.next} href="/worlds/zustand">
        <span>开源项目 · Zustand</span><strong>动手追踪一次状态更新 →</strong></Link>}
    </aside>
  </div>;
}

function Heading({ label, title, children }) {
  return <header className={s.heading}>
    <div className={s.kicker}>{label}</div><h1>{title}</h1><p>{children}</p>
  </header>;
}

function Readings({ items }) {
  return <div className={s.two}>{items.map((item) => <section className={s.panel} key={item.title}>
    <div className={s.kicker}>{item.title}</div>
    <h2>{item.question}</h2><p>{item.body}</p>
    <Link className={s.more} href={atlasPath(item.target)}>{findEntry(item.target).label ?? findEntry(item.target).title} →</Link>
  </section>)}</div>;
}

export function Foundations() {
  return <div className={s.inner}>
    <Heading label="基础学科" title="遇到哪类问题，就补哪一块基础">从一个看不懂的现象出发。每门学科都可以回到一个机器人专题或推演。</Heading>
    <Readings items={foundations} />
  </div>;
}

function SourceRow({ id, hint, language }) {
  const related = topics.filter((topic) => topic.sources.includes(id));
  const chapters = fleetStages.filter(stage => lessons[stage.id].reading.some(([key])=>key === id));
  return <li className={s.sourceRow}>
    <div><External id={id} />{language && <small>{language}</small>}</div>
    {hint && <p>{hint}</p>}
    {(related.length > 0 || chapters.length > 0) && <div className={s.tags}>
      {related.map(topic => <Link key={topic.slug} href={atlasPath(topic.slug)}>{topic.title} →</Link>)}
      {chapters.map(stage => <Link key={stage.id} href={fleetPath(stage)}>Fleet · {stage.title} →</Link>)}
    </div>}
  </li>;
}

export function Library() {
  const featured = new Set(guides.flatMap((group) => group.items.map((item) => item.source)));
  const others = Object.keys(sources).filter((id) => !featured.has(id));
  return <div className={s.inner}>
    <Heading label="资料索引" title="带着问题找原文">
      共 {Object.keys(sources).length} 份资料。先从 {featured.size} 份导读中挑一篇，按提示定位原文。带 ↗ 的链接会在新窗口打开。
    </Heading>
    <div className={s.two}>
      {guides.map((group) => <section className={s.panel} key={group.title}>
        <h2>{group.title}</h2>
        <ul className={s.sourceList}>{group.items.map(({ source, hint, language }) =>
          <SourceRow key={source} id={source} hint={hint} language={language} />)}</ul>
      </section>)}
    </div>
    {others.length > 0 && <section>
      <h2 className={s.blockTitle}>更多原始资料 <small>{others.length} 份</small></h2>
      <ul className={s.moreList}>{others.map((id) => <SourceRow key={id} id={id} />)}</ul>
    </section>}
    <footer className={s.foot}><p>球场和厂商访谈只反映个别实践，无法据此判断自家客户的购买动机。所列开源项目供学习参考。</p></footer>
  </div>;
}

const experiments = { dispatch: Dispatch, offline: Offline };

export function Lab({ lab }) {
  const Experiment = experiments[lab.slug];
  return <div className={s.inner}>
    <Heading label={"互动推演　/　" + lab.label} title={lab.title}>{lab.summary}</Heading>
    <Experiment />
    <Link className={s.more} href={lab.slug === "dispatch" ? "/fleet/dispatch" : "/fleet/recovery"}>回到 Fleet 学习路径，继续分析这组结果 →</Link>
    {lab.slug === "offline" && <section>
      <h2 className={s.blockTitle}>换个角度看断联</h2>
      <Readings items={roles} />
    </section>}
    <section>
      <h2 className={s.blockTitle}>相关专题</h2>
      <div className={s.links}>{lab.related.map((slug) => <ReadNext key={slug} slug={slug} />)}</div>
    </section>
  </div>;
}

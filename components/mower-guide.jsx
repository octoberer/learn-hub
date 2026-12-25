"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useRef } from "react";
import { mowerHref, mowerNumber as number, mowerPart, mowerParts, mowerPartsFor, mowerSourceIds, mowerTitle } from "../content/mower.js";
import { knowledge } from "../content/knowledge.js";
import { initial, plans } from "../lib/assignment.js";
import { topics } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { AssignmentField } from "./assignment-field.jsx";
import { MowerField } from "./mower-field.jsx";
import { SourceRow } from "./rows.jsx";
import "./mower.css";

function Subtopic({ topic }) {
  return <Link className="mower-subtopic" prefetch={false} href={"/guides/knowledge/" + topic.id}>
    {topic.id === "assignment" && <span className="subtopic-map" aria-hidden="true">
      <AssignmentField plan={plans(initial).find(p => p.pair === initial.pair)} minutes={initial} />
    </span>}
    <span className="subtopic-copy">
      <small>深度专题</small>
      <strong>{topic.question}</strong>
      <span>{topic.preview}</span>
    </span>
    <Icon name="arrow" size={19} />
  </Link>;
}

export function MowerGuide({ sources, warning }) {
  const params = useSearchParams();
  const part = mowerPart(params.get("part")) || mowerParts[0];
  const byId = new Map(sources.map(source => [source.id, source]));
  const children = knowledge.filter(t => t.mowerPartId && t.sources.some(id => byId.has(id)));
  const readings = part.sources.map(id => byId.get(id)).filter(Boolean);
  const team = sources.filter(source => source.uploaded && mowerPartsFor(source).includes(part));
  const reading = useRef(null);
  const map = useRef(null);

  // Reuse the catalog snapshot when following a branch, including back/forward.
  function choose(event, next, jump) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (part !== next) window.history.pushState(null, "", mowerHref(next));
    const narrow = window.matchMedia("(max-width: 760px), (max-height: 640px)").matches;
    if (jump || narrow) {
      reading.current.focus({ preventScroll: true });
      reading.current.scrollIntoView();
    } else {
      map.current.scrollIntoView({ block: "nearest" });
    }
  }

  function node(item) {
    return <a key={item.id} href={mowerHref(item)} onClick={event => choose(event, item, false)}
      aria-current={part === item ? "location" : undefined} aria-controls="reading">
      <span className="map-number">{number(item)}</span>
      <strong>{item.name}</strong>
      {children.some(t => t.mowerPartId === item.id) &&
        <span className="map-depth" aria-label="含深度专题" title="含深度专题"><Icon name="branch" size={14} /></span>}
      <span className="map-prompt">{item.prompt}</span>
    </a>;
  }

  const row = source => <SourceRow key={source.id} topics={topics} source={source} from={"?from=mower&part=" + part.id} />;
  return <article className="mower-guide">
    <header className="mower-intro">
      <div><h1>{mowerTitle}</h1>
        <p>从球场人员划定高草区，到机器定位、避障、割草和回充，选一个问题查看原文。图示综合了不同机型的方案。</p>
      </div>
      <div className="mower-actions">
        <span>{mowerParts.length} 个问题 · {sources.filter(s => mowerSourceIds.has(s.id)).length} 份精选资料</span>
        <Link href="/guides/knowledge" prefetch={false}><Icon name="layers" size={15} /> 全部外部专题</Link>
        <Bookmark slug="mower" />
      </div>
    </header>
    {warning && <p className="warning" role="alert">{warning}</p>}
    <nav id="questions" className="mower-map" ref={map} aria-label="整机专题问题" tabIndex={-1}>
      <div className="map-nodes">{mowerParts.slice(0, 6).map(node)}</div>
      <MowerField part={part} number={number(part)} />
      <div className="map-nodes">{mowerParts.slice(6).map(node)}</div>
    </nav>
    <section id="reading" ref={reading} tabIndex={-1} aria-labelledby="part-title">
      <div className="part-summary" aria-live="polite" aria-atomic="true">
        <div className="part-heading">
          <span>{number(part)}　{part.name}</span>
          <a href="#questions"><Icon name="layers" size={14} />全部问题</a>
        </div>
        <h2 id="part-title">{part.question}</h2>
        <p>{part.cue}</p>
        {children.filter(t => t.mowerPartId === part.id).map(t => <Subtopic key={t.id} topic={t} />)}
      </div>
      <aside className="part-links">
        <h3><Icon name="branch" />关联问题</h3>
        {part.links.map(([id, reason]) => {
          const next = mowerPart(id);
          return <a key={id} href={mowerHref(next)} onClick={event => choose(event, next, true)}>
            <span>{number(next)}　{next.name} <Icon name="arrow" size={14} /></span>
            {reason}
          </a>;
        })}
      </aside>
      <div className="part-sources">
        <h3><Icon name="book" />相关原文 <span className="counter">{readings.length}</span></h3>
        <ul className="source-list">{readings.map(row)}</ul>
        {team.length > 0 && <>
          <h3><Icon name="chain" />成员关联的资料 <span className="counter">{team.length}</span></h3>
          <ul className="source-list">{team.map(row)}</ul>
        </>}
      </div>
    </section>
  </article>;
}

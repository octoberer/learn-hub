"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mowerHref, mowerPart, mowerPartsFor, mowerTitle } from "../content/mower.js";
import { publishedParts, studies, topicHref } from "../content/knowledge.js";
import { assignmentPath, caseKey, clock, initial, plans } from "../lib/assignment.js";
import { topics } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { UnavailableTopic } from "./knowledge-path.jsx";
import { AssignmentField } from "./assignment-field.jsx";
import { MowerField } from "./mower-field.jsx";
import { SourceRow } from "./rows.jsx";
import "./mower.css";

const choices = plans(initial);

function AssignmentExample() {
  const [pair, setPair] = useState(initial.pair);
  const plan = choices.find(p => p.pair === pair);
  const href = pair === initial.pair ? assignmentPath : assignmentPath + "?case=" + caseKey({ ...initial, pair });
  return (
    <details className="dispatch-preview">
      <summary>试排两台车的作业区 <Icon name="down" size={14} /></summary>
      <div className="mower-example">
        <AssignmentField plan={plan} minutes={initial} />
        <div>
          <strong>两台车 {clock(0)} 出发，最晚 {clock(initial.open)} 回站</strong>
          <p>选出 1 号车要割的两个区，剩下一区交给 2 号车。</p>
          <div className="mower-pairs" role="group" aria-label="1 号车的作业区">
            {choices.map(p => <button key={p.pair} type="button" aria-pressed={p.pair === pair}
              onClick={() => setPair(p.pair)}>{p.pair[0]} + {p.pair[1]}</button>)}
          </div>
          <p className="mower-result" role="status">
            2 号车割 {plan.solo} 区。<b>{clock(plan.finish)}</b> 全部回站，
            <b data-late={plan.slack < 0}>{plan.slack < 0 ? "超时" : "提前"} {Math.abs(plan.slack)} 分钟</b>。
          </p>
          <Link prefetch={false} href={href}>调整时间并查看计算过程 <Icon name="arrow" /></Link>
        </div>
      </div>
    </details>
  );
}

export function MowerGuide({ sources, visible, warning }) {
  const params = useSearchParams();
  const current = studies.filter(t => visible.has(t.id));
  const sections = publishedParts.filter(p => visible.has(p.id));
  const requested = mowerPart(params.get("part"));
  const part = sections.find(p => p.id === requested?.id);
  const [highlight, setHighlight] = useState(null);
  const byId = new Map(sources.map(source => [source.id, source]));
  const readings = part ? part.sources.map(id => byId.get(id)).filter(Boolean) : [];
  const team = part ? sources.filter(source => source.uploaded && mowerPartsFor(source).includes(part)) : [];
  const reading = useRef(null);
  const map = useRef(null);
  const references = useRef(null);
  const jumpToPart = useRef(false);

  function showPart() {
    reading.current.focus({ preventScroll: true });
    reading.current.scrollIntoView();
  }

  // On narrow screens the newly selected section may be taller than the previous one.
  useLayoutEffect(() => {
    if (!jumpToPart.current) return;
    jumpToPart.current = false;
    showPart();
  }, [part]);

  useEffect(() => {
    function restoreReferences() {
      if (window.location.hash !== "#references" || !references.current) return;
      references.current.open = true;
      references.current.scrollIntoView();
    }
    restoreReferences();
    window.addEventListener("hashchange", restoreReferences);
    return () => window.removeEventListener("hashchange", restoreReferences);
  }, [part]);

  // Reuse the catalog snapshot when following a branch, including back/forward.
  function choose(event, next) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const narrow = window.matchMedia("(max-width: 760px), (max-height: 640px)").matches;
    if (part !== next) {
      jumpToPart.current = narrow;
      window.history.pushState(null, "", mowerHref(next));
    } else if (narrow) showPart();
    if (!narrow) map.current.scrollIntoView({ block: "start" });
  }

  if (requested && !part) return <UnavailableTopic />;

  function node(topic, index) {
    const section = sections.find(p => p.id === topic.parentId);
    const selected = part === section;
    return <li key={topic.id} onMouseEnter={() => setHighlight(topic)} onMouseLeave={() => setHighlight(null)}
      onFocus={() => setHighlight(topic)} onBlur={() => setHighlight(null)}>
      <Link className="map-question" href={topicHref(topic)} prefetch={false}>
        <span className="map-number">{String(index + 1).padStart(2, "0")}</span>
        <span><strong>{topic.question}</strong><small>{topic.preview}</small></span>
        <Icon name="arrow" />
      </Link>
      {section && <a className="map-part" href={mowerHref(section)} onClick={event => choose(event, section)}
        aria-current={selected ? "location" : undefined}>
        <Icon name="book" size={14} />{section.name} · 查阅文章
      </a>}
    </li>;
  }

  const marker = current.find(t => t.id === highlight?.id) ?? current.find(t => t.parentId === part?.id) ?? current[0];
  const row = source => <SourceRow key={source.id} topics={topics} source={source} from={"?from=mower&part=" + part.id} />;
  return <article className="mower-guide">
    <header className="mower-intro">
      <div className="mower-title">
        <h1>{mowerTitle}</h1>
        <div className="mower-actions">
          <span>{current.length} 个专题</span>
          {!!current.length && <Bookmark slug="mower" />}
        </div>
      </div>
    </header>
    {warning && <p className="warning" role="alert">{warning}</p>}
    {current.length ? <nav id="questions" className="mower-map" ref={map} aria-label="球场图专题" tabIndex={-1}>
      <MowerField part={mowerPart(marker.parentId) ?? mowerPart("field")} number={String(current.indexOf(marker) + 1).padStart(2, "0")} />
      <ol className="map-nodes">{current.map(node)}</ol>
    </nav> : <p className="sol-empty">暂无已发布的专题。</p>}
    {part && <section id="reading" ref={reading} tabIndex={-1} aria-labelledby="part-title">
      <div className="part-summary">
        <div className="part-title-row">
          <h2 id="part-title" aria-live="polite" aria-atomic="true">{part.name}</h2>
          <Bookmark slug={part.id} section={part.name} />
        </div>
        <p>{part.summary}</p>
      </div>
      {part.id === "fleet" && current.some(t => t.id === "assignment") && <AssignmentExample />}
      {readings.length + team.length > 0 && <details open key={part.id} ref={references} id="references" className="part-sources">
        <summary><Icon name="book" /> 查阅文章 <span className="counter">{readings.length + team.length}</span>
          <Icon name="down" size={16} />
        </summary>
        {readings.length > 0 && <ul className="source-list">{readings.map(row)}</ul>}
        {team.length > 0 && <>
          <h3>成员补充的资料</h3>
          <ul className="source-list">{team.map(row)}</ul>
        </>}
      </details>}
    </section>}
  </article>;
}

"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mowerHref, mowerNumber as number, mowerPart, mowerParts, mowerPartsFor, mowerSourceIds, mowerTitle } from "../content/mower.js";
import { knowledge } from "../content/knowledge.js";
import { assignmentPath, caseKey, clock, initial, plans } from "../lib/assignment.js";
import { topics } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { KnowledgePath } from "./knowledge-path.jsx";
import { AssignmentField } from "./assignment-field.jsx";
import { MowerField } from "./mower-field.jsx";
import { SourceRow } from "./rows.jsx";
import "./mower.css";

const choices = plans(initial);

function AssignmentExample({ topic }) {
  const [pair, setPair] = useState(initial.pair);
  const plan = choices.find(p => p.pair === pair);
  const href = pair === initial.pair ? assignmentPath : assignmentPath + "?case=" + caseKey({ ...initial, pair });
  return <div className="mower-example">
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
      <Link className="mower-subtopic" href={href} prefetch={false} title={topic.preview}>
        调整时间并查看计算过程 <Icon name="arrow" size={15} />
      </Link>
    </div>
  </div>;
}

export function MowerGuide({ sources, warning }) {
  const params = useSearchParams();
  const part = mowerPart(params.get("part")) || mowerParts[0];
  const byId = new Map(sources.map(source => [source.id, source]));
  const subtopics = knowledge.filter(t => t.mowerPartId && t.sources.some(id => byId.has(id)));
  const children = subtopics.filter(t => t.mowerPartId === part.id);
  const readings = part.sources.map(id => byId.get(id)).filter(Boolean);
  const team = sources.filter(source => source.uploaded && mowerPartsFor(source).includes(part));
  const reading = useRef(null);
  const map = useRef(null);
  const references = useRef(null);
  const jumpToAnswer = useRef(false);

  function showAnswer() {
    reading.current.focus({ preventScroll: true });
    reading.current.scrollIntoView();
  }

  // On narrow screens the newly selected answer may be taller than the previous one.
  useLayoutEffect(() => {
    if (!jumpToAnswer.current) return;
    jumpToAnswer.current = false;
    showAnswer();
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
  function choose(event, next, jump) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const narrow = window.matchMedia("(max-width: 760px), (max-height: 640px)").matches;
    if (part !== next) {
      jumpToAnswer.current = jump || narrow;
      window.history.pushState(null, "", mowerHref(next));
    } else if (jump || narrow) showAnswer();
    if (!jump && !narrow) map.current.scrollIntoView({ block: "nearest" });
  }

  function node(item) {
    return <a key={item.id} href={mowerHref(item)} onClick={event => choose(event, item, false)}
      aria-current={part === item ? "location" : undefined} aria-controls="reading">
      <span className="map-number">{number(item)}</span>
      <strong>{item.name}</strong>
      <span className="map-prompt">{item.prompt}</span>
    </a>;
  }

  const row = source => <SourceRow key={source.id} topics={topics} source={source} from={"?from=mower&part=" + part.id} />;
  return <article className="mower-guide">
    <KnowledgePath>
      <div className="mower-actions">
        <span>{mowerParts.length} 个问题 · {subtopics.length} 个子专题 · {sources.filter(s => mowerSourceIds.has(s.id)).length} 份精选资料</span>
        <Bookmark slug="mower" />
      </div>
    </KnowledgePath>
    <header className="mower-intro">
      <h1>{mowerTitle}</h1>
      <p>选一个问题，了解割草机如何定位、避障、作业和回充。球场图综合了不同机型的方案。</p>
    </header>
    {warning && <p className="warning" role="alert">{warning}</p>}
    <nav id="questions" className="mower-map" ref={map} aria-label="整机专题问题" tabIndex={-1}>
      <div className="map-nodes">{mowerParts.slice(0, 6).map(node)}</div>
      <MowerField part={part} number={number(part)} />
      <div className="map-nodes">{mowerParts.slice(6).map(node)}</div>
    </nav>
    <section id="reading" ref={reading} tabIndex={-1} aria-labelledby="part-title">
      <div className="part-summary" aria-live="polite" aria-atomic="true">
        <span className="part-heading">{number(part)}　{part.name}</span>
        <h2 id="part-title">{part.question}</h2>
        <p>{part.cue}</p>
      </div>
      {children.map(t => t.id === "assignment" ? <AssignmentExample key={t.id} topic={t} /> :
        <Link key={t.id} className="mower-subtopic" prefetch={false} href={"/guides/knowledge/" + t.id} title={t.preview}>
          {t.name} <Icon name="arrow" size={15} />
        </Link>)}
      {readings.length + team.length > 0 && <details key={part.id} ref={references} id="references" className="part-sources">
        <summary><Icon name="book" /> 参考资料 <span className="counter">{readings.length + team.length}</span>
          <Icon name="down" size={16} />
        </summary>
        {readings.length > 0 && <ul className="source-list">{readings.map(row)}</ul>}
        {team.length > 0 && <>
          <h3>成员补充的资料</h3>
          <ul className="source-list">{team.map(row)}</ul>
        </>}
      </details>}
      <nav className="part-links" aria-label="继续阅读">
        <span>接着读</span>
        {part.links.map(([id, reason]) => {
          const next = mowerPart(id);
          return <a key={id} href={mowerHref(next)} title={reason} onClick={event => choose(event, next, true)}>
            {next.name} <Icon name="arrow" size={14} />
          </a>;
        })}
        <a href="#questions"><Icon name="up" size={14} />回到球场图</a>
      </nav>
    </section>
  </article>;
}

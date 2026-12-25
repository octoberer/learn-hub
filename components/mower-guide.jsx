"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mowerHref, mowerNumber as number, mowerPart, mowerParts, mowerPartsFor, mowerSourceIds, mowerTitle } from "../content/mower.js";
import { knowledge } from "../content/knowledge.js";
import { assignmentPath, caseKey, clock, initial, plans } from "../lib/assignment.js";
import { topics } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import { Bookmark } from "./guide-tabs.jsx";
import { KnowledgePath, TopicCard } from "./knowledge-path.jsx";
import { AssignmentField } from "./assignment-field.jsx";
import { MowerField } from "./mower-field.jsx";
import { SourceRow } from "./rows.jsx";
import "./mower.css";

const choices = plans(initial);

function AssignmentExample({ topic }) {
  const [pair, setPair] = useState(initial.pair);
  const plan = choices.find(p => p.pair === pair);
  const href = pair === initial.pair ? assignmentPath : assignmentPath + "?case=" + caseKey({ ...initial, pair });
  return <><div className="mower-example">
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
    </div>
  </div>
  <TopicCard topic={topic} href={href}>调整时间并查看计算过程</TopicCard></>;
}

export function MowerGuide({ sources, warning }) {
  const params = useSearchParams();
  const part = mowerPart(params.get("part")) || mowerParts[0];
  const byId = new Map(sources.map(source => [source.id, source]));
  const subtopics = knowledge.filter(t => t.parentId === "mower" && (!t.sources.length || t.sources.some(id => byId.has(id))));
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
  function choose(event, next) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const narrow = window.matchMedia("(max-width: 760px), (max-height: 640px)").matches;
    if (part !== next) {
      jumpToAnswer.current = narrow;
      window.history.pushState(null, "", mowerHref(next));
    } else if (narrow) showAnswer();
    if (!narrow) map.current.scrollIntoView({ block: "nearest" });
  }

  function node(item) {
    return <a key={item.id} href={mowerHref(item)} onClick={event => choose(event, item)}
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
        <span>{mowerParts.length} 个问题 · {sources.filter(s => mowerSourceIds.has(s.id)).length} 份精选资料</span>
        <Bookmark slug="mower" />
      </div>
    </KnowledgePath>
    <header className="mower-intro">
      <h1>{mowerTitle}</h1>
      <p>从工作人员划定区域，到车队分工、割草、回站和验收。选一个问题，看看人和机器怎样配合。图中综合了不同机型的方案。</p>
    </header>
    {subtopics.filter(t=>!t.mowerPartId).map(t=><TopicCard key={t.id} topic={t}/>)}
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
        {part.example && <dl className="part-example" aria-label="作业示例">
          {part.example.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
        </dl>}
        {part.matrix && <table className="part-matrix" aria-label="主控与驱动版本兼容示例">
          <thead><tr>{part.matrix[0].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{part.matrix.slice(1).map(([name, ...values]) => <tr key={name}>
            <th scope="row">{name}</th>{values.map(text => <td key={text}>{text}</td>)}
          </tr>)}</tbody>
        </table>}
        {part.id === "field" && byId.has("course-crew") && <div className="field-case">
          <strong>球场现场记录</strong>
          <p>{byId.get("course-crew").context} 这组数据包含度假区，不能直接推算单个球场高草区能节省多少人力。</p>
        </div>}
      </div>
      {children.map(t => t.id === "assignment" ? <AssignmentExample key={t.id} topic={t} /> :
        <TopicCard key={t.id} topic={t} />)}
      {readings.length + team.length > 0 && <details key={part.id} ref={references} id="references" className="part-sources">
        <summary><Icon name="book" /> 查阅文章 <span className="counter">{readings.length + team.length}</span>
          <Icon name="down" size={16} />
        </summary>
        {readings.length > 0 && <ul className="source-list">{readings.map(row)}</ul>}
        {team.length > 0 && <>
          <h3>成员补充的资料</h3>
          <ul className="source-list">{team.map(row)}</ul>
        </>}
      </details>}
    </section>
  </article>;
}

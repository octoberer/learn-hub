"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { connections, networkPath, sourcePath, topicPath } from "../lib/library.js";
import { layoutGraph, neighborhood } from "../lib/network.js";
import { topics, topicById, dimensionById } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import "./network.css";

const narrow = () => window.matchMedia("(max-width: 800px)");
function subscribe(callback) {
  const query = narrow();
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function PageControls({ label, page, pages, choose }) {
  if (pages <= 1) return null;
  return <div className="network-pages">
    <button aria-label={label + "上一页"} disabled={!page} onClick={() => choose(page - 1)}><Icon name="back" /></button>
    {label} {page + 1} / {pages}
    <button aria-label={label + "下一页"} disabled={page >= pages - 1} onClick={() => choose(page + 1)}><Icon name="arrow" /></button>
  </div>;
}

function Diagram({ graph, selected, select, compact }) {
  const { nodes, paths, height } = layoutGraph(graph, compact);
  const [hover, setHover] = useState(null);
  const active = nodes.some(n => n.id === hover) ? hover : selected.id;
  const highlight = active !== graph.center.id;
  const incident = edge => edge.a === active || edge.b === active;
  const near = new Set(paths.filter(incident).flatMap(e => [e.a, e.b]));
  return <div className="network-canvas" role="group" aria-label="选择节点查看资料和关联理由" style={{ height }}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {paths.map(p => <path key={p.a + "/" + p.b} d={p.d} vectorEffect="non-scaling-stroke"
        className={incident(p) ? "connected" : highlight ? "muted" : ""} />)}
    </svg>
    {nodes.map(n => <button key={n.id} type="button" title={n.question || n.label}
      aria-pressed={selected.id === n.id} aria-label={n.label} data-depth={n.depth}
      className={"net-node" + (n.topic ? " topic-node" : "") + (highlight && !near.has(n.id) && n.id !== active ? " dim" : "")}
      style={{ left: n.x + "%", top: n.y + "%", "--node-width": (84 / n.count - 2) + "%" }}
      onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)}
      onClick={() => select(n)}>
      <strong>{n.label}</strong>
      <small>{n.topic ? dimensionById(n.dimension).name : n.depth === 0 ? "中心资料" : n.type || n.publisher}</small>
    </button>)}
  </div>;
}

function Details({ selected, sources, center, byTopic, href }) {
  const items = selected.topic
    ? sources.filter(s => s.topics.includes(selected.topic))
    : byTopic ? sources.filter(s => s.id !== selected.id && s.topics.some(t => selected.topics.includes(t)))
      .map(s => ({ ...s, reason: topics.filter(t => s.topics.includes(t.id) && selected.topics.includes(t.id)).map(t => t.name).join(" · ") }))
      : connections(selected, sources);
  const via = selected.parents?.map(id => sources.find(s => s.id === id)?.label).filter(Boolean);
  const common = byTopic && !selected.topic && selected.id !== center.id
    ? topics.filter(t => center.topics.includes(t.id) && selected.topics.includes(t.id)) : [];
  const isTopic = !!selected.topic;
  const subject = topicById(selected.topic || selected.topics[0]);
  const dimension = dimensionById(subject.dimension);
  return <section className="network-inspector" aria-live="polite">
    <header>
      <div>
        <p><Link prefetch={false} href={topicPath(dimension.id)}>{dimension.name}</Link>
          {!isTopic && <> / <Link prefetch={false} href={topicPath(subject.id)}>{subject.name}</Link></>}</p>
        <h2>{selected.question || selected.label}</h2>
        {!isTopic && <p>{selected.publisher} · {selected.title} · {selected.language}</p>}
        {common.length > 0 && <p>与中心资料同属{common.map(t => "「" + t.name + "」").join("、")}</p>}
        {!!via?.length && <p>通过{via.map(t => "「" + t + "」").join("、")}与中心资料相连</p>}
      </div>
      <div className="catalog-actions">
        {!isTopic && center.id !== selected.id && <Link prefetch={false} className="button" href={href(selected.id)}><Icon name="network" />设为中心</Link>}
        <Link prefetch={false} className="button" href={isTopic ? topicPath(selected.topic) : sourcePath(selected.id)}>
          {isTopic ? "查看主题" : "查看资料"}<Icon name="arrow" />
        </Link>
      </div>
    </header>
    {!items.length && <p>{byTopic ? "暂时没有同主题的其他资料。" : "还没有人添加直接关联，可以通过共同主题继续探索。"}</p>}
    <ul className="network-list">
      {items.map(item => <li key={item.id}>
        <span className="relation-kind">{byTopic ? "同主题" : item.type}</span>
        <div><Link prefetch={false} href={sourcePath(item.id)}>{item.question}</Link>
          {item.reason && <p>{item.reason}</p>}
        </div>
        {item.id !== center.id && <Link prefetch={false} href={href(item.id)} className="center-node"
          title="以此为中心" aria-label={"以此为中心 " + item.question}><Icon name="network" size={18} /></Link>}
      </li>)}
    </ul>
  </section>;
}

function Explore({ sources, center, byTopic, href, compact }) {
  const [page, setPage] = useState(0);
  const [outerPage, setOuter] = useState(0);
  const [selected, select] = useState(center);
  const size = compact ? 3 : 12;
  const graph = neighborhood(sources, center, byTopic, page, outerPage, size);
  return <>
    {graph.first.length ? <>
      <Diagram graph={graph} selected={selected} select={select} compact={compact} />
      <div className="network-key">
        <span><i />{byTopic ? "所属主题" : "直接关联"} {graph.total}</span>
        <span><i />{byTopic ? "同主题资料" : "间接关联"} {graph.extended}</span>
        <PageControls label="分支" page={page} pages={Math.ceil(graph.total / 6)}
          choose={n => { setPage(n); setOuter(0); select(center); }} />
        <PageControls label="延伸" page={outerPage} pages={Math.ceil(graph.extended / size)}
          choose={n => { setOuter(n); select(center); }} />
        <button onClick={() => select(center)} disabled={selected.id === center.id}>回到中心</button>
      </div>
    </> : <div className="empty">
      <h3>这份资料还没有直接关联</h3>
      <Link prefetch={false} className="button" href={networkPath(center.id) + "?mode=topics"}>探索共同主题</Link>
      <Link prefetch={false} className="button" href={"/upload?related=" + center.id + "&topic=" + center.topics[0]}>添加关联资料</Link>
    </div>}
    <Details selected={selected} sources={sources} center={center} byTopic={byTopic} href={href} />
  </>;
}

export function Network({ sources, initial }) {
  const center = sources.find(s => s.id === initial);
  const compact = useSyncExternalStore(subscribe, () => narrow().matches, () => false);
  const router = useRouter();
  const byTopic = useSearchParams().get("mode") === "topics";
  const href = id => networkPath(id) + (byTopic ? "?mode=topics" : "");
  return <article className="network">
    <Link prefetch={false} className="return" href="/"><Icon name="back" />返回资料库</Link>
    <div className="heading">
      <h1><Icon name="network" size={24} />资料关系图</h1>
      <div className="view-switch">
        <Link prefetch={false} aria-current={!byTopic ? "page" : undefined} href={networkPath(initial)}>资料关联</Link>
        <Link prefetch={false} aria-current={byTopic ? "page" : undefined} href={networkPath(initial) + "?mode=topics"}>共同主题</Link>
      </div>
    </div>
    <p className="description">{byTopic
      ? "按中心资料的主主题和关联主题发现其他原文。点击主题可以查看所属维度和相关资料。"
      : "连线表示编辑或上传者添加的关联。点选节点查看关联理由，也可以换一份资料作为中心。"}</p>
    <div className="network-panel">
      <label>中心资料<select value={center.id} onChange={e => router.push(href(e.target.value))}>
        {sources.map(s => <option key={s.id} value={s.id}>{s.question} · {s.publisher}</option>)}
      </select></label>
      <Explore key={String(byTopic) + compact} sources={sources} center={center} byTopic={byTopic} href={href} compact={compact} />
    </div>
  </article>;
}

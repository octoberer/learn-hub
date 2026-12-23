"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { filterSources, topicPath } from "../lib/library.js";
import { Icon } from "./icons.jsx";
import { SourceRow, Empty } from "./rows.jsx";

function Filter({ label, value, choices, onChange }) {
  return <label className="button filter">
    {value || label}<Icon name="down" size={13} />
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">全部{label}</option>
      {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
    </select>
  </label>;
}

function Lookup({ query, onChange }) {
  const input = useRef(null);
  useEffect(() => {
    const focus = (event) => {
      if (event.key !== "/" || event.ctrlKey || event.altKey || event.metaKey ||
          event.target.matches("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current.focus();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  return <div className="lookup">
    <Icon name="search" size={17} />
    <input ref={input} type="search" placeholder="搜索问题、资料或来源" aria-label="搜索资料" value={query}
      onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === "Escape") onChange(""); }} />
    {!query && <kbd>/</kbd>}
  </div>;
}

export function Directory({ sources, topics, active }) {
  const params = useSearchParams();
  const id = active?.id || "";
  const scope = filterSources(sources, topics, { topic: id });
  const options = key => Array.from(new Set(scope.map(source => source[key])));
  const selected = key => options(key).includes(params.get(key)) ? params.get(key) : "";
  const filters = {
    query: params.get("q") || "", language: selected("language"),
    kind: selected("kind"), publisher: selected("publisher"),
  };
  const filtered = Object.values(filters).some(Boolean);
  const results = filterSources(scope, topics, filters);
  const from = new URLSearchParams(params);
  if (id) from.set("from", id);
  else from.delete("from");
  const fromQuery = from.size ? "?" + from : "";

  function change(key, value) {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", topicPath(id) + (next.size ? "?" + next : ""));
  }
  const clear = () => window.history.replaceState(null, "", topicPath(id));
  const sections = [{ id: "", name: "全部资料", icon: "layers" }, ...topics];
  return <div className="directory">
    <aside className="sidebar">
      <nav aria-label="业务主题">
        <h2>业务主题</h2>
        <div className="side-items">
          {sections.map(t => <Link className="side-link" href={topicPath(t.id)} key={t.id} aria-current={id === t.id ? "page" : undefined}>
            <Icon name={t.icon} size={17} />{t.name}
            <span className="counter">{filterSources(sources, topics, { topic: t.id }).length}</span>
          </Link>)}
        </div>
      </nav>
      <div className="providers">
        <h2>资料来源</h2>
        <div className="side-items">{options("publisher").map(publisher => {
          const activePublisher = publisher === filters.publisher;
          return <button className="side-link" key={publisher} aria-pressed={activePublisher}
            onClick={() => change("publisher", activePublisher ? "" : publisher)}>
            <span className="publisher-icon" aria-hidden="true">{publisher[0]}</span>{publisher}
            {activePublisher && <Icon name="check" />}
          </button>;
        })}</div>
      </div>
    </aside>
    <section className="directory-main">
      <div className="title-line"><h1>{active?.name || "全部资料"}</h1><span className="counter">{scope.length}</span></div>
      <p className="description">{active?.description || "按业务问题查找原文。点开问题查看适用范围、相关资料，也可以记下自己的想法。"}</p>
      <div className="toolbar">
        <Lookup query={filters.query} onChange={value => change("q", value)} />
        <div className="filters">
          <Filter label="语言" value={filters.language} choices={options("language")} onChange={value => change("language", value)} />
          <Filter label="类型" value={filters.kind} choices={options("kind")} onChange={value => change("kind", value)} />
          <div className="compact-provider"><Filter label="来源" value={filters.publisher} choices={options("publisher")} onChange={value => change("publisher", value)} /></div>
        </div>
      </div>
      {filtered && <div className="filter-info"><span role="status">找到 {results.length} 份资料{filters.publisher && " · " + filters.publisher}</span>
        <button className="text-action" onClick={clear}><Icon name="clear" size={14} />清除筛选</button>
      </div>}
      {results.length ? <ul className="source-list">
        {results.map(source => <SourceRow key={source.id} source={source} topics={topics} from={fromQuery} />)}
      </ul> : <Empty title="没有匹配的资料"><p>换个关键词，或清除筛选后再试。</p><button className="button" onClick={clear}>查看{active?.name || "全部资料"}</button></Empty>}
    </section>
  </div>;
}

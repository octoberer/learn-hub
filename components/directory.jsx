"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { filterSources, networkPath, topicPath } from "../lib/library.js";
import { groups, products } from "../content/topics.js";
import { Icon } from "./icons.jsx";
import { SourceRow, Empty } from "./rows.jsx";

function Filter({ label, value, choices, onChange }) {
  return <label className="button filter">
    <span>{value || label}</span><Icon name="down" size={13} />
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

export function Directory({ sources, topics, active, warning }) {
  const params = useSearchParams();
  const router = useRouter();
  const id = active?.id || "";
  const topic = active?.group ? id : "";
  const product = products.find(p => p.id === (topic ? params.get("product") : id))?.id || "";
  const scope = filterSources(sources, topics, { topic, product });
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
  const clear = () => window.history.replaceState(null, "", topicPath(id) + (topic && product ? "?product=" + product : ""));
  const target = (t, p) => topicPath(t || p) + (t && p ? "?product=" + p : "");
  const number = t => filterSources(sources, topics, { topic: t, product }).length;
  const uploadParams = new URLSearchParams();
  if (topic) uploadParams.set("topic", topic);
  if (product) uploadParams.set("product", product);
  return <div className="directory catalog">
    <aside className="sidebar">
      <nav aria-label="知识主题" className="topic-nav">
        <Link className="side-link" href={topicPath(product)} aria-current={!topic ? "page" : undefined}>
          <Icon name="layers" size={17} />全部主题<span className="counter">{number("")}</span>
        </Link>
        {groups.map(group => <div key={group.name} id={group.name === "基础学科" ? "foundations" : undefined}>
          <h2>{group.name}</h2>
          {group.entries.map(([slug, name]) => <Link prefetch={false} className="side-link" href={target(slug, product)} key={slug} aria-current={topic === slug ? "page" : undefined}>
            {name}<span className="counter">{number(slug)}</span>
          </Link>)}
        </div>)}
      </nav>
      <label className="mobile-topics">知识主题
        <select value={topic} onChange={e => router.push(target(e.target.value, product))}>
          <option value="">全部主题</option>
          {groups.map(g => <optgroup key={g.name} label={g.name}>{g.entries.map(([slug, name]) =>
            <option key={slug} value={slug}>{name} ({number(slug)})</option>)}</optgroup>)}
        </select>
      </label>
    </aside>
    <section className="directory-main">
      <div className="heading">
        <div className="title-line"><h1>{active?.name || "全部资料"}</h1><span className="counter">{scope.length}</span></div>
        <div className="catalog-actions">
          {results.length > 0 && <Link className="button" href={networkPath(results[0].id)} title={"从「" + results[0].title + "」探索关联"}><Icon name="network" />关系图</Link>}
          <Link href={"/upload" + (uploadParams.size ? "?" + uploadParams : "")} className="button green"><Icon name="upload" />上传资料</Link>
        </div>
      </div>
      <p className="description">{active?.description || "按知识主题查找原文，或选择产品线缩小范围。点开问题可查看关联资料和笔记。"}</p>
      {warning && <p className="warning" role="alert">{warning}</p>}
      <nav className="products" aria-label="产品线">
        {[{ id: "", name: "全部产品线" }, ...products].map(p =>
          <Link key={p.id} href={target(topic, p.id)} aria-current={product === p.id ? "page" : undefined}>
            {p.icon && <Icon name={p.icon} />}{p.name}
          </Link>)}
      </nav>
      <div className="toolbar">
        <Lookup query={filters.query} onChange={value => change("q", value)} />
        <div className="filters">
          <Filter label="语言" value={filters.language} choices={options("language")} onChange={value => change("language", value)} />
          <Filter label="类型" value={filters.kind} choices={options("kind")} onChange={value => change("kind", value)} />
          <Filter label="来源" value={filters.publisher} choices={options("publisher")} onChange={value => change("publisher", value)} />
        </div>
      </div>
      {filtered && <div className="filter-info"><span role="status">找到 {results.length} 份资料{filters.publisher && " · " + filters.publisher}</span>
        <button className="text-action" onClick={clear}><Icon name="clear" size={14} />清除筛选</button>
      </div>}
      {results.length ? <ul className="source-list">
        {results.map(source => <SourceRow key={source.id} source={source} topics={topics} from={fromQuery} />)}
      </ul> : <Empty title="没有匹配的资料"><p>可以放宽筛选条件，也可以为这个主题上传资料。</p>
        {filtered ? <button className="button" onClick={clear}>清除筛选</button> : <Link className="button" href={topicPath(topic)}>查看全部产品线</Link>}</Empty>}
    </section>
  </div>;
}

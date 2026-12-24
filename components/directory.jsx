"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { communityPicks, filterSources, latestArticles, networkPath, topicPath } from "../lib/library.js";
import { community, dimensions, dimensionById, products, recent, topicById, topicsOf } from "../content/topics.js";
import { editions } from "../content/editions.js";
import { editionSources, isWeek, weekLabel } from "../lib/weeks.js";
import { matchesQuality, qualityFilters } from "../lib/quality.js";
import { Icon } from "./icons.jsx";
import { SourceRow, Empty } from "./rows.jsx";
import { mowerPath, mowerTitle, mowerParts } from "../content/mower.js";

const communitySorts = [["", "精选顺序"], ["saves", "收藏最多"], ["likes", "点赞最多"]];

function Filter({ label, value, choices, onChange, counts }) {
  return <label className="button filter">
    <span>{value || label}</span><Icon name="down" size={13} />
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">全部{label}</option>
      {choices.map(choice => <option key={choice} value={choice}>{choice}{counts && " (" + (counts.get(choice) ?? 0) + ")"}</option>)}
    </select>
  </label>;
}

function Lookup({ query, onChange }) {
  const input = useRef(null);
  const composing = useRef(false);
  const [draft, setDraft] = useState(query);

  // Next can render older search params while another keystroke is in flight.
  // Accept navigation and filter resets only when they match the current URL.
  useEffect(() => {
    if (!composing.current && query === (new URLSearchParams(window.location.search).get("q") ?? "")) {
      setDraft(query);
    }
  }, [query]);

  function edit(value) {
    setDraft(value);
    if (!composing.current) onChange(value);
  }

  useEffect(() => {
    const focus = (event) => {
      if (event.key !== "/" || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          event.target.matches("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current.focus();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  return <div className="lookup">
    <Icon name="search" size={17} />
    <input ref={input} type="search" placeholder="搜索资料、主题、标签或来源" aria-label="搜索资料" value={draft}
      onChange={event => edit(event.currentTarget.value)}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={event => {
        composing.current = false;
        edit(event.currentTarget.value);
      }}
      onKeyDown={event => {
        if (event.key !== "Escape" || composing.current || event.nativeEvent.isComposing) return;
        event.preventDefault();
        edit("");
      }} />
    {!draft && <kbd>/</kbd>}
  </div>;
}

export function Directory({ sources, topics, active, warning, current }) {
  const params = useSearchParams();
  const router = useRouter();
  const id = active?.id || "";
  const subject = topicById(id);
  const topic = subject?.id;
  const relatedTopic = topicById(subject?.relatedTopic);
  const dimension = dimensionById(subject?.dimension || id);
  const latest = id === recent.id;
  const popular = id === community.id;
  const weekly = latest || popular;
  const selectedWeek = weekly && isWeek(params.get("week")) ? params.get("week") : "";
  const week = selectedWeek || current;
  const weeks = [...new Set([current, ...editions.map(issue => issue.week), week, "all"])];
  const sort = popular && communitySorts.some(([key]) => key === params.get("sort")) ? params.get("sort") : "";
  const section = topic || dimension?.id || (weekly ? id : "");
  const product = products.find(p => p.id === (section ? params.get("product") : id))?.id || "";
  const direction = subject?.directions.includes(params.get("direction")) ? params.get("direction") : "";
  const catalog = filterSources(sources, topics, { product });
  const dated = latestArticles(editionSources(catalog, editions, week, recent.id));
  const picks = communityPicks(editionSources(catalog, editions, week, community.id), sort);
  const scope = latest ? dated : popular ? picks : filterSources(catalog, topics, { topic, dimension: dimension?.id });
  const visible = topicsOf(dimension?.id || "engineering");
  const directionCounts = new Map();
  for (const item of scope) {
    if (topic === item.topics[0] && item.direction) {
      directionCounts.set(item.direction, (directionCounts.get(item.direction) ?? 0) + 1);
    }
  }
  const counts = new Map();
  // A resource can belong to several topics in one dimension. Count it once there.
  for (const item of catalog) {
    const memberships = new Set(item.topics.flatMap(key => [key, topicById(key)?.dimension]));
    for (const key of memberships) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const options = key => Array.from(new Set(scope.map(source => source[key])));
  const selected = key => options(key).includes(params.get(key)) ? params.get(key) : "";
  const filters = {
    query: params.get("q") || "", language: selected("language"),
    kind: selected("kind"), publisher: selected("publisher"),
  };
  const quality = qualityFilters.includes(params.get("quality")) ? params.get("quality") : "";
  const filtered = !!direction || !!quality || Object.values(filters).some(Boolean);
  const results = filterSources(scope, topics, { ...filters, topic, direction })
    .filter(item => matchesQuality(item.quality, quality));
  const from = new URLSearchParams(params);
  if (id) from.set("from", id);
  else from.delete("from");
  const fromQuery = from.size ? "?" + from : "";

  function change(key, value) {
    const next = new URLSearchParams(window.location.search);
    if ((next.get(key) ?? "") === value) return;
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", topicPath(id) + (next.size ? "?" + next : ""));
  }
  function target(key, line = product, sub = "") {
    const query = new URLSearchParams();
    if (line && key) query.set("product", line);
    if (sub) query.set("direction", sub);
    if (selectedWeek && (key === recent.id || key === community.id)) query.set("week", selectedWeek);
    if (key === community.id && sort) query.set("sort", sort);
    return topicPath(key || line) + (query.size ? "?" + query : "");
  }
  const clear = () => window.history.replaceState(null, "", target(section));
  const uploadParams = new URLSearchParams();
  if (topic) uploadParams.set("topic", topic);
  else if (dimension) uploadParams.set("dimension", dimension.id);
  if (product) uploadParams.set("product", product);
  if (direction) uploadParams.set("direction", direction);
  const uploadUrl = "/upload" + (uploadParams.size ? "?" + uploadParams : "");
  return <div className="directory catalog">
    <aside className="sidebar">
      <nav className="dimension-nav" aria-label="知识维度">
        <Link prefetch={false} className="side-link" href={topicPath(product)} aria-current={!section ? "page" : undefined}>
          <Icon name="layers" size={17} />全部资料<span className="counter">{catalog.length}</span>
        </Link>
        <Link prefetch={false} className="side-link" href={target(recent.id)} aria-current={latest ? "page" : undefined}>
          <Icon name={recent.icon} size={17} />{recent.name}<span className="counter">{dated.length}</span>
        </Link>
        <Link prefetch={false} className="side-link" href={target(community.id)} aria-current={popular ? "page" : undefined}>
          <Icon name={community.icon} size={17} />{community.name}<span className="counter">{picks.length}</span>
        </Link>
        {dimensions.map(d => <Link prefetch={false} key={d.id} className="side-link" href={target(d.id)}
          aria-current={dimension?.id === d.id ? (topic ? "location" : "page") : undefined}>
          <Icon name={d.icon} size={17} />{d.name}<span className="counter">{counts.get(d.id) || 0}</span>
        </Link>)}
      </nav>
      <nav aria-label="知识主题" className="topic-nav">
        {[...new Set(visible.map(t => t.family))].map(family => <div key={family}>
          <h2>{family || (dimension ? dimension.name + "主题" : "按专业技术查找")}</h2>
          {visible.filter(t => t.family === family).map(t => <Link prefetch={false} className="side-link" href={target(t.id)} key={t.id}
            aria-current={topic === t.id ? "page" : undefined}>
            {t.name}<span className="counter">{counts.get(t.id) || 0}</span>
          </Link>)}
        </div>)}
      </nav>
      <label className="mobile-topics">知识主题
        <select value={topic || ""} onChange={e => router.push(target(e.target.value || dimension?.id))}>
          <option value="">全部主题</option>
          {dimensions.filter(d => !dimension || d.id === dimension.id).map(d => <optgroup key={d.id} label={d.name}>
            {topicsOf(d.id).map(t => <option key={t.id} value={t.id}>{t.name} ({counts.get(t.id) || 0})</option>)}
          </optgroup>)}
        </select>
      </label>
    </aside>
    <section className="directory-main">
      <div className="heading">
        <div className="title-line"><h1>{active?.name || "全部资料"}</h1><span className="counter">{scope.length}</span></div>
        <div className="catalog-actions">
          {results.length > 0 && <Link prefetch={false} className="button" href={networkPath(results[0].id)} title={"从「" + results[0].title + "」探索关联"}><Icon name="network" />关系图</Link>}
          <Link prefetch={false} href={uploadUrl} className="button green"><Icon name="upload" />上传资料</Link>
        </div>
      </div>
      {subject ? <div className="direction-bar">
        <Link prefetch={false} href={target(dimension.id)}>{dimension.name}</Link>
        <span>/</span>
        {(directionCounts.size > 0 || direction) && <Filter label="细分方向" value={direction}
          choices={subject.directions} counts={directionCounts} onChange={value => change("direction", value)} />}
        <span>{direction ? "仅显示归入该方向的资料" : "包含主主题和关联主题下的资料"}</span>
        {relatedTopic && counts.has(relatedTopic.id) && <Link prefetch={false} href={target(relatedTopic.id)}>
          <Icon name="chain" size={14} /> {dimensionById(relatedTopic.dimension).name} · {relatedTopic.name}
        </Link>}
      </div> : <p className="description">{active?.description || "按业务领域、专业技术、基础学科和技术探索查找资料。同一份资料可以出现在多个主题下。"}</p>}
      {!active && <Link prefetch={false} className="guide-entry" href={mowerPath}>
        <Icon name="layers" /><span>专题</span><strong>{mowerTitle}</strong>
        <small>{mowerParts.length} 个问题</small><Icon name="arrow" />
      </Link>}
      {warning && <p className="warning" role="alert">{warning}</p>}
      <div className={weekly ? "edition-bar" : undefined}>
        <nav className="products" aria-label="产品线">
          {[{ id: "", name: "全部产品线" }, ...products].map(p =>
            <Link prefetch={false} key={p.id} href={target(section, p.id, direction)} aria-current={product === p.id ? "page" : undefined}>
              {p.icon && <Icon name={p.icon} />}{p.name}
            </Link>)}
        </nav>
        {weekly && <label className="edition-picker">收录周
          <select aria-label="收录周" value={week} onChange={event => change("week", event.target.value === current ? "" : event.target.value)}>
            {weeks.map(value => <option key={value} value={value}>{weekLabel(value, current)}</option>)}
          </select>
        </label>}
      </div>
      <div className="toolbar">
        <Lookup query={filters.query} onChange={value => change("q", value)} />
        <div className="filters">
          <Filter label="质量" value={quality} choices={qualityFilters} onChange={value => change("quality", value)} />
          <Filter label="语言" value={filters.language} choices={options("language")} onChange={value => change("language", value)} />
          <Filter label="类型" value={filters.kind} choices={options("kind")} onChange={value => change("kind", value)} />
          <Filter label="来源" value={filters.publisher} choices={options("publisher")} onChange={value => change("publisher", value)} />
        </div>
      </div>
      {popular && <div className="community-sort" role="group" aria-label="按原站数据排序">
        {communitySorts.map(([key, name]) => <button type="button" key={key} aria-pressed={sort === key}
          onClick={() => change("sort", key)}>{name}</button>)}
        {sort && results.some(item => item.community[sort] == null) &&
          <span>缺少{sort === "likes" ? "点赞" : "收藏"}数的文章排在最后</span>}
      </div>}
      {scope.some(item => !item.quality) && <p role="status" className="warning">部分团队评价暂时无法加载，相关资料无法按质量筛选。</p>}
      {filtered && <div className="filter-info"><span role="status">找到 {results.length} 份资料{filters.publisher && " · " + filters.publisher}</span>
        <button className="text-action" onClick={clear}><Icon name="clear" size={14} />清除筛选</button>
      </div>}
      {results.length ? <ul className="source-list">
        {results.map(source => <SourceRow key={source.id} source={source} topics={topics} from={fromQuery} />)}
      </ul> : weekly && !scope.length && !product ?
        <Empty icon="history" title={week === current ? "本周暂未收录新文章" : "这一周没有收录文章"}>
          <p>可以选择其他收录周，或查看全部往期文章。</p>
          <button className="button" onClick={() => change("week", "all")}>查看全部收录周</button>
        </Empty> : <Empty title={filtered || product ? "没有匹配的资料" : "这个主题还没有资料"}>
        {filtered || product ? <p>可以放宽筛选条件，或上传新的资料。</p> : <p>分享一份文档或链接，上传时已为你选好主题。</p>}
        {filtered ? <button className="button" onClick={clear}>清除筛选</button> : product ?
          <Link prefetch={false} className="button" href={target(section, "")}>查看全部产品线</Link> :
          <Link prefetch={false} className="button" href={uploadUrl}><Icon name="upload" />上传第一份资料</Link>}
      </Empty>}
    </section>
  </div>;
}

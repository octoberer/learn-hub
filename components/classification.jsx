"use client";

import { useState } from "react";
import { dimensions, dimensionById, products, topicById, topicsOf } from "../content/topics.js";
import { normalizeClassification } from "../lib/upload.js";
import { Icon } from "./icons.jsx";

export function initialClassification(source = {}) {
  const primary = topicById(source.topics?.[0]);
  return {
    dimension: primary?.dimension || dimensionById(source.dimension)?.id || "",
    primary: primary?.id || "",
    direction: primary?.directions.includes(source.direction) ? source.direction : "",
    extra: source.topics?.slice(1) ?? [],
    tagText: source.tags?.join("，") ?? "",
    products: source.products ?? [],
  };
}

export function classificationPayload(value) {
  if (!value.primary) throw new Error("请选择知识维度和主主题。");
  return normalizeClassification({
    dimension: value.dimension, topics: [value.primary, ...value.extra],
    direction: value.direction, products: value.products,
    tags: value.tagText.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean),
  });
}

export function ClassificationFields({ value, onChange }) {
  const { dimension, primary, direction, extra, tagText } = value;
  const update = fields => onChange({ ...value, ...fields });
  const options = topicsOf(dimension);
  const families = [...new Set(options.map(t => t.family))];
  const option = t => <option key={t.id} value={t.id}>{t.name}</option>;
  function choosePrimary(id) {
    update({ primary: id, direction: "", extra: extra.filter(t => t !== id) });
  }

  return <>
    <section>
      <h2>知识维度 *</h2>
      <div className="dimension-picker" role="group" aria-label="知识维度">
        {dimensions.map(d => <button type="button" key={d.id} aria-pressed={dimension === d.id}
          onClick={() => dimension !== d.id && update({ dimension: d.id, primary: "", direction: "" })}>
          <Icon name={d.icon} size={16} />{d.name}
        </button>)}
      </div>
      <label className="input-block">主主题 *
        <select aria-label="主主题" required value={primary} disabled={!dimension} onChange={e => choosePrimary(e.target.value)}>
          <option value="">{dimension ? "选择最贴近原文的主题" : "请先选择知识维度"}</option>
          {families.length > 1 ? families.map(f => <optgroup key={f} label={f}>
            {options.filter(t => t.family === f).map(option)}
          </optgroup>) : options.map(option)}
        </select>
      </label>
      <label className="input-block">细分方向
        <select aria-label="细分方向" disabled={!primary} value={direction} onChange={e => update({ direction: e.target.value })}>
          <option value="">选填</option>
          {topicById(primary)?.directions.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
    </section>
    <section>
      <h2>关联主题 <small>选填，可跨维度</small></h2>
      <select aria-label="添加关联主题" value="" onChange={e => update({ extra: [...extra, e.target.value] })}>
        <option value="" disabled>还可以从哪些主题找到它？</option>
        {dimensions.map(d => <optgroup label={d.name} key={d.id}>
          {topicsOf(d.id).filter(t => t.id !== primary && !extra.includes(t.id)).map(option)}
        </optgroup>)}
      </select>
      {extra.length > 0 && <div className="chosen">{extra.map(id => <button key={id} type="button" className="tag"
        aria-label={"移除主题 " + topicById(id).name} onClick={() => update({ extra: extra.filter(t => t !== id) })}>
        {topicById(id).name} <Icon name="clear" size={13} />
      </button>)}</div>}
      <label className="input-block">技术标签
        <input aria-label="技术标签" value={tagText} onChange={e => update({ tagText: e.target.value })}
          placeholder="如 Kotlin，Room，SQLite" maxLength={300} />
        <small>选填，用逗号分隔，最多 8 个，每个 32 字以内。</small>
      </label>
    </section>
    <section>
      <h2>适用产品线 <small>选填</small></h2>
      {products.map(p => <label className="tick" key={p.id}>
        <input type="checkbox" checked={value.products.includes(p.id)}
          onChange={e => update({ products: e.target.checked ? [...value.products, p.id] : value.products.filter(id => id !== p.id) })} />
        {p.name}
      </label>)}
    </section>
  </>;
}

export function EditClassification({ source }) {
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/uploads/" + source.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classification: classificationPayload(value), revision: source.revision ?? 0 }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.reload();
    } catch (failure) {
      setBusy(false);
      setError(failure.message || "保存失败，请稍后重试。");
    }
  }
  if (!value) return <button className="button" onClick={() => setValue(initialClassification(source))}>
    <Icon name="edit" />编辑分类
  </button>;
  return <form className="classification-edit upload-page" onSubmit={save}>
    <fieldset className="form-side" disabled={busy}>
      <ClassificationFields value={value} onChange={setValue} />
      {error && <p role="alert" className="warning">{error}</p>}
      <button type="submit" className="button green">{busy ? "保存中…" : "保存分类"}</button>{" "}
      <button type="button" className="button" onClick={() => { setError(""); setValue(null); }}>取消</button>
    </fieldset>
  </form>;
}

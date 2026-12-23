"use client";

import { useState } from "react";
import { relationTypes } from "../lib/library.js";
import { Icon } from "./icons.jsx";

export function RelationFields({ options, rows, onChange }) {
  const available = options.filter(o => !rows.some(([id]) => id === o.id));
  function update(id, reason, type) {
    onChange(rows.map(row => row[0] === id ? [id, reason, type] : row));
  }
  return <div className="relation-fields">
    <p>可选多份。每条关联都会在双方的资料页和关系图中显示。</p>
    <select aria-label="添加关联资料" value="" disabled={!available.length}
      onChange={e => onChange([...rows, [e.target.value, "", relationTypes[0]]])}>
      <option value="" disabled>{available.length ? "从资料库选择" : "已选全部资料"}</option>
      {available.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}
    </select>
    {rows.map(([id, reason, type = relationTypes[0]]) => {
      const title = options.find(o => o.id === id)?.title ?? id;
      return <div className="chosen-item" key={id}>
        <div>{title}<button type="button" aria-label={"移除关联 " + title} onClick={() => onChange(rows.filter(r => r[0] !== id))}><Icon name="clear" /></button></div>
        <select aria-label={"关联类型 " + title} value={type} onChange={e => update(id, reason, e.target.value)}>
          {relationTypes.map(name => <option key={name}>{name}</option>)}
        </select>
        <input aria-label="关联理由" placeholder="选填，说明两者的联系" value={reason}
          maxLength={120} onChange={e => update(id, e.target.value, type)} />
      </div>;
    })}
  </div>;
}

export function EditRelations({ source, options }) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState(source.related);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/uploads/" + source.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ related: rows, revision: source.revision ?? 0 }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.reload();
    } catch (e) {
      setBusy(false);
      setError(e.message || "保存失败，请稍后重试。");
    }
  }
  if (!editing) return <button className="button" onClick={() => setEditing(true)}><Icon name="edit" />编辑关联</button>;
  return <form className="relation-edit" onSubmit={save}>
    <fieldset disabled={busy}>
      <legend>编辑我添加的关联</legend>
      <RelationFields options={options} rows={rows} onChange={setRows} />
      <p>其他资料指向此处的关联由对方维护。</p>
      {error && <div className="warning" role="alert">{error}</div>}
      <button type="submit" className="button green">{busy ? "保存中…" : "保存关联"}</button>{" "}
      <button type="button" className="button" onClick={() => { setRows(source.related); setError(""); setEditing(false); }}>取消</button>
    </fieldset>
  </form>;
}

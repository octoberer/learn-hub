"use client";

import { readingLimit, relationTypes } from "../lib/library.js";
import { Icon } from "./icons.jsx";

export function RelationFields({ options, rows, onChange }) {
  const available = options.filter(o => !rows.some(([id]) => id === o.id));
  function update(id, reason, type) {
    onChange(rows.map(row => row[0] === id ? [id, reason, type] : row));
  }
  return <div className="relation-fields">
    <p>按推荐顺序添加，说明下一篇能解决什么问题。「延伸阅读」默认展示前 {readingLimit} 篇写明理由的资料，其余可展开查看。</p>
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
        <input aria-label="关联理由" placeholder="选填，例如用球场夜班案例对照作业时间窗" value={reason}
          maxLength={120} onChange={e => update(id, e.target.value, type)} />
      </div>;
    })}
  </div>;
}

"use client";

import { useState } from "react";
import { rankAllocations } from "../../lib/fleet-model.js";
import s from "./fleet.module.css";

function route(vehicle) {
  const plots = vehicle.segments.filter(part => part.key !== "转场");
  return plots.map(part=>part.key).join(" → ") || "待命";
}

export function Allocations({ transfer }) {
  const [deadlineFirst, setDeadlineFirst] = useState(false);
  const [all, setAll] = useState(false);
  const ranked = rankAllocations(transfer, deadlineFirst);
  const best = ranked[0];
  const tied = ranked.filter(row=>row.finish===best.finish && row.total===best.total);
  return <details className={s.reveal}>
    <summary>进阶推演 · 让程序比较全部 {ranked.length} 种分配</summary>
    <p>每块地只能交给甲或乙，有 2 × 2 × 2 × 2 种归属，包含一台车全程待命。每辆车先割本区，再去对侧，不返程。区内移动不计时，跨区最多一次，因此同一区内的先后顺序不影响结果。</p>
    <p>上方转场滑块也控制这里。先设为 6 分钟，再切换下面两个目标，看看排在第一位的分配怎么变。</p>
    <div className={s.choices} role="group" aria-label="分配目标">
      <button type="button" aria-pressed={!deadlineFirst} onClick={()=>setDeadlineFirst(false)}>尽早完工</button>
      <button type="button" aria-pressed={deadlineFirst} onClick={()=>setDeadlineFirst(true)}>准时且总占用少</button>
    </div>
    <div className={s.insight} aria-live="polite">
      <strong>转场 {transfer} 分钟 · 首选方案 {best.finish} 分钟完工，两车合计 {best.total} 分钟</strong>
      <p>{deadlineFirst ? "先排除超过 40 分钟的方案，再按总占用从少到多排序。总占用相同时优先早完工。" : "先按最后一台车的结束时间排序。同一时刻完工时，优先考虑总占用较少的方案。"}
        两项指标相同的首选方案共有 {tied.length} 种。</p>
    </div>
    <table className={s.table}>
      <caption>共 {ranked.filter(plan=>plan.onTime).length} 种准时 · 时间单位为分钟</caption>
      <thead><tr><th>甲车</th><th>乙车</th><th>完工</th><th>合计</th></tr></thead>
      <tbody>{ranked.slice(0,all ? ranked.length : 4).map(plan=><tr key={plan.title}>
        {plan.vehicles.map(vehicle=><td key={vehicle.name}>{route(vehicle)}</td>)}
        <td data-late={!plan.onTime}>{plan.finish}{!plan.onTime && " 超时"}</td><td>{plan.total}</td>
      </tr>)}</tbody>
    </table>
    <div className={s.choices}><button type="button" aria-expanded={all} onClick={()=>setAll(!all)}>
      {all ? "只看前 4 种" : "展开全部 16 种"}</button></div>
    <p>为什么只在小例子里穷举？两台车面对 20 块不可拆分的地，就有 1,048,576 种分配。若区内路线也计时，还得考虑访问顺序。下一步可以阅读下方 OR-Tools 的路线示例。</p>
  </details>;
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { editFleet, fleetPath, fleetStages, fleetStatus, maxFleetNote, numberOf } from "../../lib/fleet.js";
import { useGame } from "../game-frame.jsx";
import s from "./fleet.module.css";

export function Check({ check }) {
  const [selection, setSelection] = useState(null);
  return <section className={s.check}>
    <h2>换个条件，自己判断</h2>
    <p>{check.prompt}</p>
    <div role="group" aria-label="自测选项" className={s.answers}>
      {check.options.map(([answer],i) => <button key={answer} type="button"
        aria-pressed={i === selection} onClick={() => setSelection(i)}>
        <span>{String.fromCharCode(65+i)}</span>{answer}</button>)}
    </div>
    <div aria-live="polite">{selection !== null && <p className={s.feedback} data-correct={selection === check.answer}>
      <strong>{selection === check.answer ? "判断正确。" : "再想一步。"}</strong>{check.options[selection][1]}</p>}</div>
  </section>;
}

export function Notebook({ id, prompt }) {
  const { progress, ready, save } = useGame();
  const [message, setMessage] = useState("");
  const stage = fleetStages.find(item=>item.id===id);
  const index = fleetStages.indexOf(stage);
  const next = fleetStages[index+1];
  const prev = fleetStages[index-1];
  const entry = progress.fleet[id];
  const done = Boolean(entry?.doneAt);
  const { count, next: pending } = fleetStatus(progress);
  const savedChapters = fleetStages.slice(0,index).filter(item=>progress.fleet[item.id]?.note?.trim());
  function update(changes) {
    const stored = save(current => editFleet(current, id, changes));
    setMessage(stored ? "已保存到此浏览器" : "浏览器存储不可用，仅本次会话有效");
  }
  return <>
    <section className={s.notebook}>
      <h2>{next ? "记下你的推理" : "写下你的 Fleet 方案"}</h2>
      {!next && savedChapters.length > 0 && <details className={s.reveal}>
        <summary>回看前面 {savedChapters.length} 章的笔记</summary>
        {savedChapters.map(item => <div key={item.id}><Link href={fleetPath(item)}>{numberOf(item)}　{item.title} →</Link>
          <p className={s.preserved}>{progress.fleet[item.id].note}</p></div>)}
      </details>}
      <label htmlFor="fleet-note">{prompt}</label>
      <textarea value={entry?.note ?? ""} id="fleet-note" disabled={!ready} rows={next?4:8} maxLength={maxFleetNote}
        onChange={e=>update({ note:e.target.value })} placeholder="可选。写给自己看，随时可以修改。" />
      <div className={s.saveState}>
        <span>{message || "自动保存到当前浏览器，按飞书账号区分"}</span>
        <span>{entry?.note?.length ?? 0} / {maxFleetNote}</span>
      </div>
      <div className={s.standard}><strong>学到什么程度可以继续？</strong><p>{stage.goal}</p></div>
      <div className={s.actions}>
        <button type="button" disabled={!ready} className={done ? "button" : "button primary"}
          onClick={()=>update({doneAt: done ? null : new Date().toISOString()})}>
          {done ? "✓ 已学完 · 撤销标记" : "标记本章学完"}</button>
        <span role="status">{count===fleetStages.length ? "八章已全部学完" : "已学 "+count+" / "+fleetStages.length+" 章"}</span>
        <Link href="/log">航行日志 →</Link>
      </div>
    </section>
    <nav aria-label="切换章节" className={s.turn}>
      <Link href={fleetPath(prev)}>← {prev ? prev.title : "路径总览"}</Link>
      {next ? <Link href={fleetPath(next)}>下一章 · {next.title} →</Link> :
        <Link href={fleetPath(pending && pending.id!==id ? pending : null)}>{pending && pending.id!==id ? "继续学习 · "+pending.title : "回到路径总览"} →</Link>}
    </nav>
  </>;
}

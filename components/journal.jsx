"use client";

import { useState } from "react";
import Link from "next/link";
import { completedMissions, hasProgress } from "../lib/progress.js";
import { worlds, levelKey, worldPath } from "../lib/worlds.js";
import { useGame } from "./game-frame.jsx";
import { Intro } from "./game-ui.jsx";

const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });

function exportLog(progress, done, learned) {
  const lines = ["# 系统群岛 · 航行日志", ""];
  if (progress.goal) lines.push("本次探索目标 · " + progress.goal, "");
  for (const { world, level, date } of learned) {
    lines.push("## " + world.project + " · " + level.title, "", dateFormat.format(new Date(date)),
      "", level.goal, "", level.source.href, "");
  }
  for (const mission of done) {
    const note = progress.notes[mission.id];
    lines.push("## " + mission.title, "", dateFormat.format(new Date(note.doneAt)), "", note.evidence, "");
  }
  const file = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "系统群岛-航行日志.md";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Journal() {
  const { progress, legacy, ready, save, setStatus } = useGame();
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");
  const done = completedMissions(progress);
  const learned = worlds.flatMap((world) => world.levels.map((level) => ({
    world, level, date: progress.learning[levelKey(world, level)],
  }))).filter(({ date }) => date);

  function saveGoal(event) {
    event.preventDefault();
    const goal = (draft ?? progress.goal).trim().slice(0, 120);
    const saved = save((current) => ({ ...current, goal }));
    setDraft(null);
    setMessage(saved ? "已保存" : "本次会话已记录");
  }

  function importLegacy() {
    const saved = save((current) => hasProgress(current) ? current : legacy);
    if (saved) setStatus("旧本地存档已导入当前账号。");
  }

  return <>
    <Intro title="航行日志" subtitle="回顾已经读懂的源码与原理，记录下一个想弄懂的问题。" />
    <div className="whole-list">
      {ready && !hasProgress(progress) && hasProgress(legacy) && <section className="panel">
        <h2>旧本地存档</h2><p className="muted region-lead">这个浏览器里有之前未绑定账号的游玩记录。</p>
        <button className="button action-stack" type="button" onClick={importLegacy}>导入到当前飞书账号</button>
      </section>}
      <section className="panel mission-proof">
        <h2>我的探索目标</h2>
        <form onSubmit={saveGoal}>
          <label htmlFor="goal">这轮想独立做成什么？</label>
          <textarea id="goal" name="goal" maxLength={120} rows={2} disabled={!ready}
            placeholder="如：看懂状态库如何保存数据、通知变化和解除订阅。"
            value={draft ?? progress.goal} onChange={(event) => { setDraft(event.target.value); setMessage(""); }} />
          <button className="button primary" type="submit" disabled={!ready}>保存目标</button>{" "}
          <span className="good small" role="status">{message}</span>
        </form>
      </section>
      {(learned.length > 0 || done.length > 0) && <div>
        <button className="button" type="button" onClick={() => exportLog(progress, done, learned)}>导出通关记录</button>
      </div>}
      {learned.length > 0 ? <div className="journal-grid">{learned.map(({ world, level, date }) =>
        <article className="panel journal-entry" key={levelKey(world, level)}>
          <p className="muted small">{world.project} · {dateFormat.format(new Date(date))}</p>
          <h2>{level.title}</h2>
          <p>{level.goal}</p><Link href={worldPath(world, level)}>重温关卡</Link>
        </article>)}</div> : <section className="panel journal-empty">
        <h2>学习记录</h2><p className="muted">完成一个学习关卡后，可以从这里返回源码和演练。</p>
        <Link className="button" href="/">前往项目地图</Link>
      </section>}
      {done.length > 0 && <section className="panel">
        <div className="study-footer"><h2>旧版通关记录</h2><Link href="/map" className="source-link">旧版世界地图</Link></div>
        <div className="journal-grid study-levels">{done.map((mission) => {
          const note = progress.notes[mission.id];
          return <article className="panel journal-entry" key={mission.id}>
            <h2>{mission.title}</h2>
            <div className="good small">{dateFormat.format(new Date(note.doneAt))} · ＋{mission.xp} XP</div>
            <p>{note.evidence}</p><Link href={`/quests/${mission.id}`}>查看关卡与步骤</Link>
          </article>;
        })}</div>
      </section>}
    </div>
  </>;
}

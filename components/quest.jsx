"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { regions, missions } from "../lib/campaign.js";
import { emptyNote, missionStatus, regionMissions } from "../lib/progress.js";
import { useGame } from "./game-frame.jsx";
import { Intro, QuestLink, RegionTitle, statusText } from "./game-ui.jsx";

export function QuestIndex() {
  const { progress } = useGame();
  return <>
    <Intro title="关卡手册" subtitle="可以预览每一关。提交当前关的实验凭证后，下一关会解锁。" />
    <div className="whole-list">{regions.map((region) =>
      <section key={region.id} className="panel list-panel" style={{ "--region": region.color }}>
        <RegionTitle region={region} />
        <p className="muted">{region.goal}</p>
        <div className="region-quests">{regionMissions(region.id).map((mission) =>
          <QuestLink key={mission.id} mission={mission} progress={progress} />)}</div>
      </section>)}</div>
  </>;
}

function defaultSimulation() {
  return { online: true, screen: 3, disk: 3, remote: 3, recent: ["已加载样例。三个位置各有 3 条记录。"] };
}

function Simulator() {
  const [state, change] = useState(defaultSimulation);

  function network() {
    change((previous) => {
      const online = !previous.online;
      const remote = online ? previous.disk : previous.remote;
      const event = online ? `恢复网络，服务端确认的记录已更新为 ${remote} 条。`
        : "网络已断开，服务端暂时保留之前确认的值。";
      return { ...previous, online, remote, recent: [event, ...previous.recent].slice(0, 4) };
    });
  }

  function addRecord() {
    change((previous) => {
      const disk = previous.disk + 1;
      const event = previous.online ? "新增记录已写入本地并同步到服务端。" : "新增记录只写入本地，等待恢复网络。";
      return { ...previous, disk, screen: disk, remote: previous.online ? disk : previous.remote,
        recent: [event, ...previous.recent].slice(0, 4) };
    });
  }

  function restart() {
    change((previous) => ({ ...previous, screen: previous.disk,
      recent: [`页面从设备存储恢复，共显示 ${previous.disk} 条记录。`, ...previous.recent].slice(0, 4) }));
  }

  return <section className="panel" aria-label="数据演练台">
    <div className="sim-head">
      <h2>数据演练台</h2><span className={`sim-state ${state.online ? "" : "offline"}`}>{state.online ? "网络已连接" : "离线"}</span>
    </div>
    <div className="sim-metrics">
      <div><span className="muted small">页面显示</span><strong>{state.screen}</strong></div>
      <div><span className="muted small">本地存储</span><strong>{state.disk}</strong></div>
      <div><span className="muted small">服务端</span><strong>{state.remote}</strong></div>
    </div>
    <div className="sim-actions">
      <button className="button" type="button" onClick={network}>{state.online ? "切换为离线" : "恢复网络"}</button>
      <button className="button" type="button" onClick={addRecord}>累计 1 条</button>
      <button className="button" type="button" onClick={restart}>模拟 App 重启</button>
      <button className="button" type="button" onClick={() => change(defaultSimulation())}>重置演练</button>
    </div>
    <ol className="sim-events" aria-live="polite">{state.recent.map((event, index) => <li key={index}>{event}</li>)}</ol>
  </section>;
}

export function Quest({ id }) {
  const { progress, ready, save, setStatus } = useGame();
  const title = useRef(null);
  const mission = missions.find((candidate) => candidate.id === id);
  const region = regions.find((candidate) => candidate.id === mission.region);
  const index = missions.indexOf(mission);
  const previous = missions[index - 1];
  const next = missions[index + 1];
  const status = missionStatus(mission, progress);
  const note = progress.notes[mission.id] ?? emptyNote(mission);
  const editable = ready && status === "current";
  const remaining = note.checks.filter((step) => !step).length;
  const hasEvidence = Boolean(note.evidence.trim());
  const hint = (remaining ? `还有 ${remaining} 个步骤待完成。` : "已勾选所有实施步骤。") +
    (hasEvidence ? "" : " 请填写实验记录。");

  function update(change) {
    return save((current) => {
      if (missionStatus(mission, current) !== "current") return current;
      const pending = current.notes[id] ?? emptyNote(mission);
      const replacement = change(pending);
      if (replacement === pending) return current;
      return { ...current, notes: { ...current.notes, [id]: replacement } };
    });
  }

  function toggleStep(index, checked) {
    update((pending) => {
      const checks = [...pending.checks];
      checks[index] = checked;
      return { ...pending, checks };
    });
  }

  function complete(event) {
    event.preventDefault();
    if (!editable || remaining || !hasEvidence) return;
    const saved = update((pending) => {
      if (!pending.evidence.trim() || !pending.checks.every(Boolean)) return pending;
      return { ...pending, evidence: pending.evidence.trim(), doneAt: new Date().toISOString() };
    });
    if (saved) setStatus(`已通关，获得 ${mission.xp} XP。`);
    title.current?.focus({ preventScroll: true });
  }

  return <>
    <div className="intro"><div>
      <h1 ref={title} tabIndex={-1}>{mission.title}</h1>
      <div className="heading-meta muted small">
        <Link href="/quests">关卡手册</Link><span>{region.name}</span><span>{mission.duration}</span>
        <span className={`quest-status ${status}`}>{statusText[status]}</span><span>＋{mission.xp} XP</span>
      </div>
    </div></div>
    <div className="quest-layout">
      <div className="quest-main">
        <section className="panel">
          <h2>关卡目标</h2><p className="mission-goal">{mission.goal}</p>
          <div className="step-list" aria-label="实施步骤">{mission.steps.map((step, position) =>
            <label className="step" key={step}>
              <input type="checkbox" checked={note.checks[position]} disabled={!editable}
                onChange={(event) => toggleStep(position, event.target.checked)} /><span>{step}</span>
            </label>)}</div>
        </section>
        {mission.simulator && <Simulator />}
      </div>
      <aside className="panel mission-proof">
        <h2>通关凭证</h2><p>{mission.proof}</p>
        <details className="muted small"><summary>查看凭证示例</summary><p>{mission.sample}</p></details>
        {status === "locked"
          ? <div className="gate-panel"><p className="muted">完成「{previous.title}」后，可以提交本关凭证。</p>
            <Link href={`/quests/${previous.id}`} className="button block">查看前置关卡</Link></div>
          : <form onSubmit={complete}>
            <label htmlFor="proof">{status === "done" ? "已记录的凭证" : "实验记录"}</label>
            <textarea id="proof" name="proof" maxLength={6000} readOnly={!editable} value={note.evidence}
              onChange={(event) => update((pending) => ({ ...pending, evidence: event.target.value }))}
              placeholder="记录你做了什么、看到了什么，或贴上结果链接。" />
            {status === "done" ? <>
              <p className="good">已通关 · ＋{mission.xp} XP</p>
              <Link href={next ? `/quests/${next.id}` : "/log"} className="button primary block">
                {next ? "前往下一关" : "查看航行日志"}
              </Link>
            </> : <>
              <button type="submit" className="button primary block" disabled={!editable || remaining > 0 || !hasEvidence}>
                提交凭证并通关
              </button>
              <small className="muted">{hint}</small>
            </>}
          </form>}
      </aside>
    </div>
  </>;
}

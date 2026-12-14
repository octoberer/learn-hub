"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { missions, regions } from "../lib/campaign.js";
import { drawMap } from "../lib/chart.js";
import { completedMissions, firstCurrent, missionStatus, regionMissions } from "../lib/progress.js";
import { useGame } from "./game-frame.jsx";
import { Intro, Meter, QuestLink, RegionTitle } from "./game-ui.jsx";

function getRegionState(region, progress) {
  const levels = regionMissions(region.id);
  if (completedMissions(progress, levels).length === levels.length) return "done";
  return levels.some((mission) => missionStatus(mission, progress) === "current") ? "current" : "locked";
}

export function WorldMap() {
  const { progress, setStatus } = useGame();
  const canvas = useRef(null);
  const [selected, setSelected] = useState(null);
  const active = selected ?? firstCurrent(progress)?.region ?? regions.at(-1).id;
  const region = regions.find(({ id }) => id === active);
  const levels = regionMissions(region.id);
  const completed = completedMissions(progress, levels).length;
  const current = levels.find((mission) => missionStatus(mission, progress) === "current");
  const previous = missions[missions.indexOf(levels[0]) - 1];
  const finished = completed === levels.length;
  const nextAction = current ?? (finished ? levels.at(-1) : levels[0]);
  const done = completedMissions(progress).length;

  useEffect(() => drawMap(canvas.current), []);

  function select(island) {
    setSelected(island.id);
    setStatus("已选择" + island.name);
  }

  return <>
    <Intro title="世界地图" subtitle={progress.goal
      ? `本次探索目标 · ${progress.goal}`
      : "在五个技术区域完成实际实验，用通关凭证记录你的工程判断。"}>
      <div className="intro-progress">
        <div className="meter-title"><span className="muted">全图进度</span><strong>{done} / {missions.length} 关</strong></div>
        <Meter done={done} total={missions.length} />
      </div>
    </Intro>
    <div className="board">
      <section className="map" aria-label="系统群岛互动地图">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="map-compass" aria-hidden="true">N<b /></div>
        {regions.map((island) => {
          const status = getRegionState(island, progress);
          return <button key={island.id} type="button" className={`map-marker ${status}`}
            style={{ "--x": island.position[0] + "%", "--y": island.position[1] + "%", "--region": island.color }}
            aria-label={island.name} aria-pressed={island.id === region.id} onClick={() => select(island)}>
            <span className="marker-dot" aria-hidden="true">{status === "done" ? "✓" : island.sigil}</span>
            <span className="marker-label" aria-hidden="true">{island.name}</span>
          </button>;
        })}
        <div className="map-caption"><i aria-hidden="true" /><span>主线航路</span></div>
      </section>
      <aside className="panel inspector" aria-label="当前区域" style={{ "--region": region.color }}>
        <RegionTitle region={region} />
        <p className="region-lead muted">{region.goal}</p>
        <div className="region-meter">
          <div className="meter-title"><span className="muted">区域进度</span><strong>{completed} / {levels.length} 关</strong></div>
          <Meter done={completed} total={levels.length} />
        </div>
        <div className="region-quests">
          {levels.map((mission) => <QuestLink key={mission.id} mission={mission} progress={progress} />)}
        </div>
        {!current && !finished && previous && <p className="region-lead muted small">完成「{previous.title}」可解锁。</p>}
        <div className="action-stack">
          <Link className={`button ${current ? "primary" : ""} block`} href={`/quests/${nextAction.id}`}>
            {current ? "开始关卡" : finished ? "查看通关凭证" : "查看解锁条件"}
          </Link>
        </div>
      </aside>
    </div>
    <section className="world-index" aria-label="区域列表">
      <div className="world-grid">{regions.map((island) => {
        const islandLevels = regionMissions(island.id);
        return <button key={island.id} type="button" className="world-tile" style={{ "--region": island.color }}
          aria-pressed={island.id === region.id} onClick={() => select(island)}>
          <strong><span aria-hidden="true">{island.sigil}</span>{island.name}</strong>
          <small>{completedMissions(progress, islandLevels).length} / {islandLevels.length} 关
            {getRegionState(island, progress) === "locked" && " · 待解锁"}</small>
        </button>;
      })}</div>
    </section>
  </>;
}

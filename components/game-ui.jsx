import Link from "next/link";
import { missionStatus } from "../lib/progress.js";

export const statusText = { done: "已通关", current: "可挑战", locked: "待解锁" };

export function Intro({ title, subtitle, children }) {
  return (
    <div className="intro">
      <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
      {children}
    </div>
  );
}

export function Meter({ done, total }) {
  return <progress className="meter" aria-label="通关进度" value={done} max={total} />;
}

export function QuestLink({ mission, progress }) {
  const status = missionStatus(mission, progress);
  return <Link className="quest-link" href={`/quests/${mission.id}`}>
    <strong>{mission.title}</strong><span className={`quest-status ${status}`}>{statusText[status]}</span>
  </Link>;
}

export function RegionTitle({ region }) {
  return <h2 className="region-heading">
    <span className="region-icon" aria-hidden="true">{region.sigil}</span>{region.name}
  </h2>;
}

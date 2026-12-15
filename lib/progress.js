import { readFleet } from "./fleet.js";
import { missions } from "./campaign.js";
import { worlds, levelKey } from "./worlds.js";

export const legacyKey = "systems-archipelago.v1";
export const accountKey = (accountId) => legacyKey + ".feishu." + accountId;
export const emptyProgress = () => ({ goal: "", notes: {}, learning: {}, fleet: {} });
export const emptyNote = (mission) => ({ checks: mission.steps.map(() => false), evidence: "", doneAt: null });

export function loadProgress(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (!stored || typeof stored !== "object") return emptyProgress();
    const notes = {};
    for (const mission of missions) {
      const note = stored.notes?.[mission.id];
      if (!note || typeof note !== "object") continue;
      const checks = mission.steps.map((_, index) => note.checks?.[index] === true);
      const evidence = typeof note.evidence === "string" ? note.evidence.slice(0, 6000) : "";
      const completed = typeof note.doneAt === "string" && Number.isFinite(Date.parse(note.doneAt));
      const doneAt = completed && checks.every(Boolean) && evidence.trim() ? note.doneAt : null;
      notes[mission.id] = { checks, evidence, doneAt };
    }
    const goal = typeof stored.goal === "string" ? stored.goal.slice(0, 120) : "";
    const learning = {};
    for (const world of worlds) {
      for (const level of world.levels) {
        const key = levelKey(world, level);
        const date = stored.learning?.[key];
        if (typeof date === "string" && Number.isFinite(Date.parse(date))) learning[key] = date;
      }
    }
    return { goal, notes, learning, fleet: readFleet(stored.fleet) };
  } catch {
    return emptyProgress();
  }
}

export function hasProgress(progress) {
  return Boolean(progress.goal || Object.keys(progress.fleet ?? {}).length || Object.keys(progress.learning ?? {}).length || Object.values(progress.notes).some(({ evidence, checks }) =>
    evidence.trim() || checks.some(Boolean)));
}

export function missionStatus(mission, progress) {
  if (progress.notes[mission.id]?.doneAt) return "done";
  const previous = missions[missions.indexOf(mission) - 1];
  return !previous || progress.notes[previous.id]?.doneAt ? "current" : "locked";
}

export function completedMissions(progress, levels = missions) {
  return levels.filter((mission) => missionStatus(mission, progress) === "done");
}

export function regionMissions(regionId) {
  return missions.filter((mission) => mission.region === regionId);
}

export function firstCurrent(progress) {
  return missions.find((mission) => missionStatus(mission, progress) === "current");
}

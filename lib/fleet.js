// Only the short index is needed by the journal and account storage.
// The lesson text and reading guides are loaded by the protected stage page.
export const fleetStages = [
  { id: "ground", title: "地块与边界", minutes: 12, topic: "geometry",
    question: "地图上圈了 800 平方米，实际割多少？",
    goal: "用边界和禁入区算出净面积，解释重复覆盖为什么不能累加。" },
  { id: "coverage", title: "单机覆盖", minutes: 15, topic: "robotics",
    question: "同一块地，换个方向为什么会慢？",
    goal: "把草地拆成作业带，用行驶距离、掉头和准备时间估算工时。" },
  { id: "dispatch", title: "两车分工", minutes: 15, topic: "scheduling",
    question: "分得更均匀，球场就能更早开放吗？",
    goal: "算出两种分工的转场临界点，分别比较完工时间和两车总用时。" },
  { id: "model", title: "作业与执行", minutes: 18, topic: "architecture",
    question: "甲车退出，乙车接手，原来的作业算失败吗？",
    goal: "分开描述作业、地块、分配和执行，保留换车前后的事实。" },
  { id: "events", title: "消息与状态", minutes: 15, topic: "iot",
    question: "旧消息最后才到，App 应该显示哪一条？",
    goal: "从事件还原当前进度，区分消息到达、业务受理和现场执行。" },
  { id: "recovery", title: "断联与接管", minutes: 18, topic: "distributed",
    question: "失联五分钟，能让另一台车接手吗？",
    goal: "分辨未知、已停止和已完成，说明重试、去重与改派的不同条件。" },
  { id: "compare", title: "仿真与评估", minutes: 15, topic: "simulation",
    question: "平均快两分钟，为什么可能更常迟到？",
    goal: "用同一组假设对照两种策略，解释平均用时、准时次数和最坏结果。" },
  { id: "design", title: "系统设计", minutes: 25, topic: "architecture",
    question: "从圈地到完工，怎样设计一套能解释结果的 Fleet？",
    goal: "用一次迟到的完工消息检验方案，说清每个决定由谁做、依据是什么。" },
];

export const fleetPath = (stage) => stage ? "/fleet/" + stage.id : "/fleet";
export const numberOf = (stage) => String(fleetStages.indexOf(stage) + 1).padStart(2, "0");
export const fleetMinutes = fleetStages.reduce((total, stage) => total + stage.minutes, 0);
export const maxFleetNote = 3000;

export function fleetStatus(progress) {
  const completed = (stage) => Boolean(progress.fleet?.[stage.id]?.doneAt);
  const remaining = fleetStages.filter((stage) => !completed(stage));
  return { completed, count: fleetStages.length - remaining.length, next: remaining[0] };
}

export function readFleet(saved) {
  const entries = {};
  for (const { id } of fleetStages) {
    const value = saved?.[id];
    if (!value) continue;
    const note = typeof value.note === "string" ? value.note.slice(0, maxFleetNote) : "";
    const doneAt = typeof value.doneAt === "string" && Number.isFinite(Date.parse(value.doneAt)) ? value.doneAt : null;
    if (doneAt || note.trim()) entries[id] = { note, doneAt };
  }
  return entries;
}

export function editFleet(current, id, changes) {
  const entry = { note: "", doneAt: null, ...current.fleet?.[id], ...changes };
  const fleet = { ...current.fleet, [id]: entry };
  if (!entry.note && !entry.doneAt) delete fleet[id];
  return { ...current, fleet };
}

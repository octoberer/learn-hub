const times = { A: 10, B: 10, C: 20, D: 20 };
export const plans = [
  { title: "各割一侧", paths: [["A", "B"], ["C", "D"]] },
  { title: "交叉分工", paths: [["A", "转场", "C"], ["D", "转场", "B"]] },
];

export function schedule({ title, paths }, transfer) {
  const vehicles = paths.map((path, i) => {
    const segments = path.map((key) => ({ key, minutes: times[key] ?? transfer }));
    return { name: i === 0 ? "甲车" : "乙车", segments, duration: segments.reduce((sum, part) => sum + part.minutes, 0) };
  });
  const durations = vehicles.map((vehicle) => vehicle.duration);
  return { title, vehicles, finish: Math.max(...durations), total: durations.reduce((sum, t) => sum + t, 0) };
}

// Tutorial assumptions: a rectangular east strip is excluded. All lengths are in metres.
export function groundArea(width) {
  const excluded = width * 20;
  return { excluded, net: 800 - excluded };
}

export function coverage(alongLongEdge) {
  const run = alongLongEdge ? 30 : 20;
  const count = Math.ceil((alongLongEdge ? 20 : 30) / 2);
  const distance = run * count;
  const turns = count - 1;
  return { run, count, distance, turns, seconds: 60 + distance * 60 / 40 + turns * 10 };
}

export function evaluatePlans(lastTransfer) {
  const transfers = [6, 6, 6, lastTransfer];
  return plans.map((plan) => {
    const days = transfers.map((value) => schedule(plan, value).finish);
    return {
      title: plan.title, days, onTime: days.filter((t) => t <= 40).length,
      mean: days.reduce((total, t) => total + t, 0) / days.length,
      worst: Math.max(...days),
    };
  });
}

export const messages = [
  { seq: 12, captured: "06:05", received: "06:05:04", area: 240 },
  { seq: 11, captured: "06:03", received: "06:05:15", area: 120 },
  { seq: 12, captured: "06:05", received: "06:05:19", area: 240 },
];

// All messages belong to a single run and stream. Replays carry the same payload.
export function replay(count) {
  const arrived = messages.slice(0, count);
  const distinct = new Map(arrived.map((item) => [item.seq, item]));
  const last = arrived.at(-1);
  const newest = distinct.get(Math.max(...distinct.keys()));
  return { arrived, last, newest, kept: distinct.size };
}

// A bit selects a vehicle for one indivisible plot. With nonnegative transfers,
// no return trip and no time windows per plot, home first minimizes crossings.
export function rankAllocations(transfer, deadlineFirst) {
  const plots = Object.keys(times);
  const results = Array.from({ length: 2 ** plots.length }, (_, mask) => {
    const paths = [0, 1].map((vehicle) => {
      const chosen = plots.filter((_, i) => ((mask >> i) & 1) === vehicle);
      const isLocal = (plot) => (["A", "B"].includes(plot) ? 0 : 1) === vehicle;
      const remote = chosen.filter((plot) => !isLocal(plot));
      return [...chosen.filter(isLocal), ...(remote.length ? ["转场", ...remote] : [])];
    });
    const plan = schedule({ title: String(mask), paths }, transfer);
    return { ...plan, onTime: plan.finish <= 40 };
  });
  return results.sort((a, b) => {
    if (deadlineFirst) {
      if (a.onTime !== b.onTime) return a.onTime ? -1 : 1;
      if (a.onTime && a.total !== b.total) return a.total - b.total;
    }
    return a.finish - b.finish || a.total - b.total;
  });
}

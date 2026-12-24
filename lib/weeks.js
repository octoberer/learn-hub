const shanghaiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

function addDays(day, count) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function currentWeek(now = new Date()) {
  const today = shanghaiDate.format(now);
  const day = new Date(today + "T00:00:00Z").getUTCDay();
  return addDays(today, -((day + 6) % 7));
}

export function isWeek(value) {
  if (value === "all") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const monday = new Date(value + "T00:00:00Z");
  return monday.getUTCDay() === 1 && monday.toISOString().slice(0, 10) === value;
}

export function weekLabel(week, current) {
  if (week === "all") return "全部收录周";
  const prefix = week === current ? "本周 · " : week === addDays(current, -7) ? "上周 · " : "";
  const sunday = addDays(week, 6);
  const end = sunday.slice(0, 4) === week.slice(0, 4) ? sunday.slice(5) : sunday;
  return prefix + week.replaceAll("-", "/") + " – " + end.replaceAll("-", "/");
}

export function editionSources(sources, editions, week, column) {
  const byId = new Map(sources.map(item => [item.id, item]));
  const found = new Set();
  for (const issue of editions) {
    if (week !== "all" && issue.week !== week) continue;
    for (const id of issue[column]) {
      if (byId.has(id)) found.add(byId.get(id));
    }
  }
  return [...found];
}

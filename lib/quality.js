import { InputError } from "./upload.js";

export const verdicts = [
  { id: "recommend", label: "推荐", hint: "值得优先读", reasons: ["讲解清楚", "示例实用", "依据充分", "贴合业务"] },
  { id: "reference", label: "可参考", hint: "部分内容有用", reasons: ["适合入门", "适合查阅", "需要基础", "示例偏少"] },
  { id: "issue", label: "有问题", hint: "建议核查", reasons: ["链接失效", "内容过时", "疑似错误", "题文不符"] },
];

export const qualityFilters = ["有人推荐", "有人反馈问题", "我已评价", "暂无评价"];

export function matchesQuality(summary, filter) {
  if (!filter) return true;
  if (!summary) return false;
  switch (filter) {
    case "有人推荐": return summary.counts.recommend > 0;
    case "有人反馈问题": return summary.counts.issue > 0;
    case "我已评价": return !!summary.mine;
    case "暂无评价": return summary.total === 0;
    default: return false;
  }
}

export function normalizeRating(input) {
  const option = verdicts.find(v => v.id === input?.verdict);
  if (!option || Object.keys(input).some(key => key !== "verdict" && key !== "reasons")) {
    throw new InputError("请选择一种资料评价。");
  }
  const reasons = input.reasons === undefined ? [] : input.reasons;
  if (!Array.isArray(reasons) || reasons.length > option.reasons.length ||
      new Set(reasons).size !== reasons.length || reasons.some(r => !option.reasons.includes(r))) {
    throw new InputError("请选择与评价对应的理由。");
  }
  return { verdict: option.id, reasons };
}

// The server selects the account and source. A replacement never adds a second vote.
export function replaceRating(rows, id, voter, rating) {
  const current = rows.find(r => r.id === id && r.voter === voter);
  if (!current && !rating) return rows;
  if (current && rating && current.name === rating.name && current.verdict === rating.verdict &&
      current.reasons.length === rating.reasons.length && rating.reasons.every(reason => current.reasons.includes(reason))) {
    return rows;
  }
  const next = rows.filter(r => r.id !== id || r.voter !== voter);
  if (rating) next.push({ id, voter, ...rating });
  return next;
}

// Old votes were submitted with a counts-only notice. Never join them to
// names from the activity log. Only send attributed votes on the detail page.
export function ratingDetail(rows, voter) {
  const reviews = rows.filter(row => row.name && row.at).sort((a, b) => b.at - a.at)
    .map(({ name, verdict, reasons, voter: author }) => ({ name, verdict, reasons, mine: author === voter }));
  return { ...summarize(rows, voter), reviews };
}

export function summarize(rows, voter) {
  const counts = { recommend: 0, reference: 0, issue: 0 };
  const reasons = {};
  let mine = null;
  for (const row of rows) {
    counts[row.verdict]++;
    for (const name of row.reasons) reasons[name] = (reasons[name] ?? 0) + 1;
    if (row.voter === voter) mine = { verdict: row.verdict, reasons: row.reasons };
  }
  return { total: rows.length, counts, reasons, mine };
}

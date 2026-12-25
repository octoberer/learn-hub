import { InputError } from "./upload.js";

export const verdicts = [
  { id: "recommend", label: "推荐", hint: "值得优先读", reasons: ["讲解清楚", "示例实用", "依据充分", "贴合业务"] },
  { id: "reference", label: "可参考", hint: "部分内容有用", reasons: ["适合入门", "适合查阅", "需要基础", "示例偏少"] },
  { id: "issue", label: "有问题", hint: "建议核查", reasons: ["链接失效", "内容过时", "疑似错误", "题文不符"] },
];

export const commentLimit = 1000;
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
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(key => !["verdict", "reasons", "comment"].includes(key))) {
    throw new InputError("请检查资料评价。");
  }
  const raw = input.comment === undefined ? "" : input.comment;
  if (typeof raw !== "string" || raw.length > commentLimit) throw new InputError("评价内容最多 1000 字。");
  const comment = raw.trim();
  const option = verdicts.find(v => v.id === input.verdict);
  if (!option && (input.verdict != null || !comment)) throw new InputError("请选择评价或填写评价内容。");
  const allowed = option?.reasons ?? [];
  const reasons = input.reasons === undefined ? [] : input.reasons;
  if (!Array.isArray(reasons) || reasons.length > allowed.length ||
      new Set(reasons).size !== reasons.length || reasons.some(r => !allowed.includes(r))) {
    throw new InputError("请选择与评价对应的理由。");
  }
  return { verdict: option?.id ?? null, reasons, ...(comment && { comment }) };
}

// The server selects the account and source. A replacement never adds a second vote.
export function replaceRating(rows, id, voter, rating) {
  const current = rows.find(r => r.id === id && r.voter === voter);
  if (!current && !rating) return rows;
  if (current && rating && current.name === rating.name && current.verdict === rating.verdict && current.comment === rating.comment &&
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
    .map(({ name, verdict, reasons, comment, voter: author }) => ({
      name, verdict, reasons, ...(comment && { comment }), mine: author === voter,
    }));
  const summary = summarize(rows, voter);
  const own = reviews.find(r => r.mine);
  if (own?.comment) summary.mine.comment = own.comment;
  return { ...summary, reviews };
}

export function summarize(rows, voter) {
  const counts = { recommend: 0, reference: 0, issue: 0 };
  const reasons = {};
  let mine = null;
  for (const row of rows) {
    if (row.verdict) counts[row.verdict]++;
    for (const name of row.reasons) reasons[name] = (reasons[name] ?? 0) + 1;
    if (row.voter === voter) mine = { verdict: row.verdict, reasons: row.reasons };
  }
  return { total: rows.length, counts, reasons, mine };
}

import { dimensionById, products, topicById } from "../content/topics.js";

export const sourcePath = (id) => "/sources/" + id;
export const readingLimit = 3;
export const relationTypes = ["补充阅读", "原理与应用", "方案对照", "场景案例", "环节衔接"];
export const topicPath = (id) => id ? "/" + id : "/";

export function latestArticles(sources) {
  return sources.filter(item => item.published && !item.uploaded)
    .sort((a, b) => b.published.localeCompare(a.published));
}

export function communityPicks(sources, sort) {
  const picks = sources.filter(item => item.community && !item.uploaded);
  if (sort !== "saves" && sort !== "likes") return picks;
  // Keep the curated order for ties and put undisclosed counts after public ones.
  return picks.sort((a, b) => (b.community[sort] ?? -1) - (a.community[sort] ?? -1));
}

export function filterSources(sources, topics, { dimension, topic, direction, product, query, language, kind, publisher } = {}) {
  const words = (query ?? "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return sources.filter((item) => {
    if (dimension && !item.topics.some(id => topicById(id)?.dimension === dimension)) return false;
    if (topic && !item.topics.includes(topic)) return false;
    if (direction && (item.topics[0] !== topic || item.direction !== direction)) return false;
    if (product && !item.products.includes(product)) return false;
    if (language && item.language !== language) return false;
    if (kind && item.kind !== kind) return false;
    if (publisher && item.publisher !== publisher) return false;
    if (!words.length) return true;
    const fields = [item.title, item.label, item.question, item.section, item.context, item.publisher, item.author, item.creator, item.published, item.direction, ...(item.tags ?? []),
      ...topics.filter(t => item.topics.includes(t.id)).flatMap(t => [t.name, t.family, dimensionById(t.dimension)?.name]),
      ...products.filter(t => item.products.includes(t.id)).map(t => t.name)];
    const text = fields.join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

// Derive backlinks at read time so a removed item cannot leave a dead link.
export function connections(source, sources) {
  const byId = new Map(sources.map(item => [item.id, item]));
  const seen = new Set([source.id]);
  const result = [];
  function add(item, [, reason = "", type = relationTypes[0]], incoming = false) {
    if (!item || seen.has(item.id)) return;
    const { id, question, label, title, publisher, language } = item;
    seen.add(id);
    result.push({ id, question, label: label || title, publisher, language, reason, type, incoming });
  }
  for (const row of source.related) add(byId.get(row[0]), row);
  for (const item of sources) {
    if (seen.has(item.id)) continue;
    const match = item.related.find(([id]) => id === source.id);
    if (match) add(item, match, true);
  }
  return result;
}

// Keep the author's order. A mention on another page isn't a recommendation here.
export function furtherReading(links) {
  const featured = [];
  const more = [];
  for (const link of links) {
    if (!link.incoming && link.reason?.trim() && featured.length < readingLimit) featured.push(link);
    else more.push(link);
  }
  return { featured, more };
}

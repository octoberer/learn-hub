import { products } from "../content/topics.js";

export const sourcePath = (id) => "/sources/" + id;
export const topicPath = (id) => id ? "/" + id : "/";

export function filterSources(sources, topics, { topic, product, query, language, kind, publisher } = {}) {
  const words = (query ?? "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return sources.filter((item) => {
    if (topic && !item.topics.includes(topic)) return false;
    if (product && !item.products.includes(product)) return false;
    if (language && item.language !== language) return false;
    if (kind && item.kind !== kind) return false;
    if (publisher && item.publisher !== publisher) return false;
    if (!words.length) return true;
    const fields = [item.title, item.question, item.section, item.context, item.publisher, item.author, ...item.tags,
      ...topics.filter(t => item.topics.includes(t.id)).map(t => t.name),
      ...products.filter(t => item.products.includes(t.id)).map(t => t.name)];
    const text = fields.join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

// Derive backlinks at read time so a removed item cannot leave a dead link.
export function connections(source, sources) {
  const outgoing = new Map(source.related);
  const result = [];
  for (const [id, reason] of outgoing) {
    const item = sources.find(s => s.id === id);
    if (item && item !== source) result.push({ id, question: item.question, language: item.language, reason });
  }
  for (const item of sources) {
    if (item === source || outgoing.has(item.id)) continue;
    const match = item.related.find(([id]) => id === source.id);
    if (match) result.push({ id: item.id, question: item.question, language: item.language, reason: match[1], incoming: true });
  }
  return result;
}

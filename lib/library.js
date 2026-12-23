export const sourcePath = (id) => "/sources/" + id;
export const topicPath = (id) => id ? "/" + id : "/";

export function filterSources(sources, topics, { topic, query, language, kind, publisher } = {}) {
  const words = (query ?? "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return sources.filter((item) => {
    if (topic && !item.topics.includes(topic)) return false;
    if (language && item.language !== language) return false;
    if (kind && item.kind !== kind) return false;
    if (publisher && item.publisher !== publisher) return false;
    if (!words.length) return true;
    const fields = [item.title, item.question, item.section, item.context, item.publisher, ...item.tags,
      ...topics.filter(t => item.topics.includes(t.id)).map(t => t.name)];
    const text = fields.join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

import atlas from "../content/atlas.json" with { type: "json" };

export const { routes, labs, foundations, guides, sources, roles } = atlas;
export const topics = routes.flatMap((route) => route.topics);
export const sections = [
  { slug: "foundations", title: "基础学科", count: foundations.length, unit: "门" },
  { slug: "library", title: "资料索引", count: Object.keys(sources).length, unit: "份" },
];
const entries = new Map([...topics, ...labs, ...sections].map((entry) => [entry.slug, entry]));
export const findEntry = (slug) => entries.get(slug);
export const atlasPath = (slug) => "/atlas/" + slug;
export const trackFor = (topic) => routes.find((route) => route.topics.includes(topic));
export const relatedLabs = (topic) => labs.filter((lab) =>
  lab.related.includes(topic.slug) || (lab.slug === "offline" && roles.some((role) => role.target === topic.slug))
);

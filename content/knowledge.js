import { mowerTitle, mowerPath, mowerHref, mowerParts } from "./mower.js";

// Only include a study here once its question can be answered and checked.
// A map location, a draft or a list of sources never publishes a study.
export const studies = [
  {
    id: "assignment",
    parentId: "fleet",
    name: "多车任务分配与时间窗",
    question: "两台割草机怎么分工，才能在球场开放前交场？",
    preview: "两台车 07:00 出发，最晚 08:00 回站。三种分工中，只有一种赶得上。",
    lead: "两台车 07:00 从 R 站出发，分头完成 A、B、C 三区的割草任务。每区只割一次，两台车都回站才算交场。把每台车的转场、割草和回站时间相加，比较三种分工中最后一台车的回站时刻。",
    sources: ["assignment", "routes", "windows"],
  },
  {
    id: "feedback",
    parentId: "app",
    name: "指令送达与任务反馈",
    question: "车已接单，App 就能显示「作业中」吗？",
    preview: "2 号车已经接单，但还没报告开工。看哪一条消息能改变界面状态。",
    lead: "不能。App 要等目标车辆报告当前任务已开始执行。正常上报时，2 号车在 08:00:02 接受任务 T42，直到 08:03:00 才传回第一条割草进度。此时界面才能从「已接单」改为「作业中」。",
    takeaway: "核对消息时，先看车辆和任务号，再看版本，最后看车端报告的执行状态。本例约定同一任务的版本号递增。实际接入时，需要和车端约定什么信号代表刀盘已经开始割草。",
    sources: ["delivery-receipt", "ros-action", "ordering"],
  },
];

export const publishedParts = [...new Set(studies.map(t => t.parentId))]
  .map(id => mowerParts.find(part => part.id === id)).filter(Boolean);
export const knowledge = [
  { id: "mower", name: mowerTitle, href: mowerPath, sources: [] },
  ...publishedParts.map(part => ({ ...part, parentId: "mower", href: mowerHref(part) + "#reading" })),
  ...studies,
];

export const topicHref = (topic) => topic.href ?? "/guides/knowledge/" + topic.id;

// Keep the path to visible descendants even when a section has no articles of its own.
export function visibleTopicIds(sources, topics = knowledge) {
  const live = new Set(sources.map((source) => source.id));
  const visible = new Set();
  for (const topic of topics) {
    if (topic.href) continue;
    if (topic.sources.length && !topic.sources.some(id => live.has(id))) continue;
    visible.add(topic.id);
    for (const parent of ancestors(topic, topics)) visible.add(parent.id);
  }
  return visible;
}

// Membership in the tree is independent of search filters and temporarily hidden sources.
export const hasSubtopics = (topic, topics = knowledge) => topics.some(t => t.parentId === topic.id);

export function ancestors(topic, topics = knowledge) {
  const path = [];
  while (topic?.parentId) {
    const parent = topics.find((t) => t.id === topic.parentId);
    if (!parent || path.includes(parent)) throw new Error("专题路径无效：" + topic.id);
    path.unshift(parent);
    topic = parent;
  }
  return path;
}

export function topicTree(topics, query = "") {
  const search = query.trim().toLowerCase();
  function branch(parentId, includeAll) {
    return topics
      .filter((t) => t.parentId === parentId)
      .flatMap((t) => {
        const hit = includeAll || [t.name, t.question, t.keywords].join(" ").toLowerCase().includes(search);
        const children = branch(t.id, includeAll || t.name.toLowerCase().includes(search));
        return (hit && t.available) || children.length ? [{ ...t, children }] : [];
      });
  }
  return branch(undefined, !search);
}

export const knowledgeBookmarks = knowledge.map((t) => ({
  id: "guide-" + t.id,
  name: t.name,
  href: topicHref(t),
  sources: !t.href && t.sources.length ? t.sources : undefined,
}));

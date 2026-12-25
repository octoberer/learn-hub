import { mowerTitle, mowerPath, mowerHref, mowerParts } from "./mower.js";
import { mowerStudies } from "./mower-studies.js";

export const knowledge = [
  { id: "mower", name: mowerTitle, href: mowerPath, sources: [] },
  ...mowerParts.map((part) => ({ ...part, parentId: "mower", href: mowerHref(part) + "#reading" })),
  {
    id: "charging",
    parentId: "coverage",
    preview: "看两台车如何预约同一个充电位，以及车端如何确认对接和充电。",
    name: "共享资源与机器人回充",
    question: "两台车共用一个充电位，第二台什么时候能进桩？",
    lead: "调度端把回充排进车队的作业计划。1 号车先拿到 R 站的预约，2 号车在等待区排队。切换对接结果，看看什么时候可以把充电位交给下一台车。",
    takeaway: "示例假设只有一个充电位，按申请顺序排队。预约由调度端管理，对接和充电由车端分别确认。室内停靠位预约原型只解释排队方式，实际充电信号取决于车型。",
    leadSource: "rmf",
    sources: ["rmf", "rmf-reservation", "charging-dock"],
  },
  {
    id: "feedback",
    parentId: "app",
    preview: "跟踪一条作业指令，分清服务端收到、车端接受和车辆开始作业。",
    name: "指令送达与任务反馈",
    question: "按下开始后，界面何时可以显示「作业中」？",
    lead: "工作人员向 2 号车下发任务 T42。按消息到达的顺序查看 App，试试换成一条迟到的进度，或上一轮任务的回报。",
    takeaway:
      "示例按任务编号和任务内递增的版本号判断新旧。服务回执、动作反馈和设备影子分别来自不同资料，三者并不共享一套协议。实际接入时要先核对车端如何定义开始执行。",
    sources: ["delivery-receipt", "ros-action", "ordering"],
  },
  {
    id: "assignment",
    parentId: "fleet",
    preview: "在球场图上切换三种分工，调整各区的割草时长和开放时间，看看哪台车决定交场时间。",
    name: "多车任务分配与时间窗",
    question: "两台割草机怎么分工，才能在球场开放前交场？",
    lead: "两台车 07:00 同时从 R 站出发，A、B、C 三区各割一次。假设电量充足，途中无需充电。最后一台车回站时，球场才能交给运营人员。",
    sources: ["assignment", "routes", "windows"],
  },
  ...mowerStudies,
];

export const topicHref = (topic) => topic.href ?? "/guides/knowledge/" + topic.id;

// Keep the path to visible descendants even when a section has no articles of its own.
export function visibleTopicIds(sources, topics = knowledge) {
  const live = new Set(sources.map((source) => source.id));
  const visible = new Set();
  for (const topic of topics) {
    if (!topic.href && topic.sources.length && !topic.sources.some(id => live.has(id))) continue;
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

import { mowerTitle, mowerPath } from "./mower.js";

export const knowledge = [
  { id: "mower", name: mowerTitle, href: mowerPath, sources: [] },
  {
    id: "charging",
    parentId: "mower",
    mowerPartId: "coverage",
    preview: "看两台车如何预约同一个充电位，以及车端如何确认对接和充电。",
    name: "共享资源与机器人回充",
    question: "两台车共用一个充电位，第二台什么时候能进桩？",
    lead: "1 号车先拿到 R 站的预约，2 号车在等待区排队。切换对接结果，看看什么时候可以把充电位交给下一台车。",
    takeaway: "示例假设只有一个充电位，按申请顺序排队。预约由调度端管理，对接和充电由车端分别确认。室内停靠位预约原型只解释排队方式，实际充电信号取决于车型。",
    sources: ["rmf", "rmf-reservation", "charging-dock"],
  },
  {
    id: "feedback",
    parentId: "mower",
    mowerPartId: "app",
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
    parentId: "mower",
    mowerPartId: "fleet",
    preview: "在球场图上切换三种分工，调整各区的割草时长和开放时间，看看哪台车决定交场时间。",
    name: "多车任务分配与时间窗",
    question: "两台割草机怎么分工，才能在球场开放前交场？",
    lead: "两台车 07:00 同时从 R 站出发，A、B、C 三区各割一次。最后一台车回站时，球场才能交给运营人员。",
    sources: ["assignment", "routes", "windows"],
  },
];

export const topicHref = (topic) => topic.href ?? "/guides/knowledge/" + topic.id;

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
  sources: t.sources.length ? t.sources : undefined,
}));

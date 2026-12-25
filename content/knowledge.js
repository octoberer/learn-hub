import { mowerTitle, mowerPath } from "./mower.js";

export const knowledge = [
  {
    id: "assignment",
    name: "多车任务分配与时间窗",
    group: "任务调度",
    question: "总路程更短，车队就能更早交场吗？",
    lead: "从可选车辆出发，比较总里程和最后一辆车的完工时间，再加入场地开放的限制。",
    takeaway:
      "分配模型先决定谁适合做哪项任务。路线模型还要安排访问顺序。交场期限约束的是完成时刻，计算时还要为修剪和离场留出时间。",
    sources: ["assignment", "routes", "windows"],
  },
  {
    id: "charging",
    name: "共享资源与机器人回充",
    group: "能源与回充",
    question: "两台车共用一个充电位，谁负责哪一步？",
    lead: "对照何时安排回充、如何排队、设备怎样确认已经充电。",
    takeaway: "专属桩与共享目的地需要不同的队列规则。即使预约成功，也还要区分到达、实际对接和开始充电这三条反馈。",
    sources: ["rmf", "rmf-reservation", "charging-dock"],
  },
  {
    id: "feedback",
    name: "指令送达与任务反馈",
    group: "通信与运维",
    question: "按下开始后，界面何时可以显示「作业中」？",
    lead: "沿一次请求追踪服务端和车端的反馈，再看消息乱序时如何判断进度。",
    takeaway:
      "服务收到请求、设备接受任务、设备执行完成分别需要对应的证据。核对发出方、任务标识和版本后，才能解释一条反馈的含义。",
    sources: ["delivery-receipt", "ros-action", "ordering"],
  },
];

export const knowledgeBookmarks = [
  ...knowledge.map((t) => ({
    id: "guide-" + t.id,
    name: t.name,
    href: "/guides/knowledge/" + t.id,
    sources: t.sources,
  })),
  { id: "guide-mower", name: mowerTitle, href: mowerPath },
];

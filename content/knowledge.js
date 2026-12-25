import { mowerTitle, mowerPath } from "./mower.js";

export const knowledge = [
  {
    id: "assignment",
    mowerPartId: "fleet",
    preview: "在球场图上切换三种分工，调整各区的割草时长和开放时间，看看哪台车决定交场时间。",
    name: "多车任务分配与时间窗",
    group: "任务调度",
    question: "两台割草机怎么分工，才能在球场开放前交场？",
    lead: "两台车 07:00 同时从 R 站出发，A、B、C 三区各割一次。最后一台车回站时，球场才能交给运营人员。",
    sources: ["assignment", "routes", "windows"],
  },
  {
    id: "charging",
    mowerPartId: "coverage",
    preview: "看两台车如何预约同一个充电位，以及车端如何确认对接和充电。",
    name: "共享资源与机器人回充",
    group: "能源与回充",
    question: "两台车共用一个充电位，谁负责哪一步？",
    lead: "对照何时安排回充、如何排队、设备怎样确认已经充电。",
    takeaway: "专属桩与共享目的地需要不同的队列规则。即使预约成功，也还要区分到达、实际对接和开始充电这三条反馈。",
    sources: ["rmf", "rmf-reservation", "charging-dock"],
  },
  {
    id: "feedback",
    mowerPartId: "app",
    preview: "跟踪一条作业指令，分清服务端收到、车端接受和车辆开始作业。",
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

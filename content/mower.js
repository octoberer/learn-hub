// Parts reuse catalog IDs. A reading can appear under several questions.
export const mowerTitle = "一台智能割草机是如何工作的？";
export const mowerPath = "/guides/mower";

export const mowerParts = [
  {
    id: "field", name: "球场作业", prompt: "谁需要它？",
    question: "球场把高草区交给机器人，工作人员的哪些事变了？",
    cue: "从现场人员关心的割草效果和维护工作入手，再看球道开放时间如何影响机器的作业安排。",
    sources: ["course", "turf-window", "rough-cost", "maintenance", "night-fleet", "ifa-mowers", "windows", "blade-disc"],
    links: [["app", "工作人员如何划出今天要割的区域？"], ["fleet", "一台车赶不上作业窗口怎么办？"]],
  },
  {
    id: "machine", name: "整机构造", prompt: "靠什么割草？",
    question: "从电池到刀片，哪些部件一起完成一次切割？",
    cue: "对照整机框图和刀盘近景，分别找出行走与切割用的驱动。再看刀片磨损为什么也会影响一次充电能割完的面积。",
    sources: ["mower-blocks", "mower-prototype", "blade-disc", "battery-pack", "motor", "maintenance", "mbse"],
    links: [["drive", "两侧车轮怎样配合转向？"], ["coverage", "刀盘的有效割幅怎样影响路线？"]],
  },
  {
    id: "drive", name: "运动控制", prompt: "怎样转弯？",
    question: "地图上的一个弯，怎么变成左右车轮的不同速度？",
    cue: "以差速底盘为例，先沿目标速度找到两侧轮速，再从编码器读数往回看。留意指令、实际转速和估计位置的区别。",
    sources: ["wheel-speeds", "motor", "feedback", "can-bus", "odometry"],
    links: [["location", "轮子在草地上打滑时，位置还能靠什么校正？"], ["sense", "谁会要求底盘减速或停下？"]],
  },
  {
    id: "sense", name: "环境感知", prompt: "前面有障碍吗？",
    question: "车前是高草还是障碍物，传感器能看出什么？",
    cue: "从探头朝向和回波图看一次误报可能从哪里来。再对照激光测距与减速区域。视觉检测放在末尾，供探索未来方案。",
    sources: ["grass-echo", "ultrasonic", "lidar", "collision-zones", "metrics", "vision"],
    links: [["coverage", "障碍物怎样影响原来的割草路径？"], ["diagnosis", "现场看不到障碍，如何回看当时的观测？"]],
  },
  {
    id: "location", name: "定位建图", prompt: "我在哪里？",
    question: "机器怎么知道自己还在作业区内？",
    cue: "日本 RTK 版可从差分定位和航点导航读起。激光版可从激光测距、SLAM 和坐标变换读起。两条线都要把车的位置与地图边界放到一起。",
    sources: ["positioning", "mower-rtk", "virtual-edge", "lidar", "slam", "transforms", "odometry", "gps-rover"],
    links: [["app", "地图上的边界由谁设定？"], ["coverage", "知道位置后，怎么走遍整个区域？"]],
  },
  {
    id: "coverage", name: "覆盖与回充", prompt: "怎样割完整块地？",
    question: "一块有树、有禁入区的草地，怎样安排割草、掉头和回充？",
    cue: "先在地图上扣除不能进入的区域，再对比同一块地的几种条带走法。电量不足时，另看从驶近充电桩到确认充电的过程。",
    sources: ["overlap", "costmap", "work-width", "swath-order", "paths", "charging-dock"],
    links: [["machine", "车身宽度和一次能割多宽由什么决定？"], ["fleet", "多台车如何共用一个充电位？"]],
  },
  {
    id: "app", name: "遥控器与 App", prompt: "怎样下发作业？",
    question: "工作人员画好作业区、按下开始，界面该显示什么？",
    cue: "从真实产品的作业区设置出发，对照指令回执和长任务反馈，找出「已送达」「执行中」「已完成」各自需要的依据。再看断网时屏幕可能保留什么。",
    sources: ["work-area", "touch", "delivery-receipt", "ros-action", "offline", "network-payload", "xhr-progress"],
    links: [["cloud", "App 和后台看到的进度为什么不一致？"], ["location", "画出的区域如何对应现场位置？"]],
  },
  {
    id: "cloud", name: "设备通信", prompt: "怎样传回进度？",
    question: "云端的进度停在 60%，车也停了吗？",
    cue: "沿着车内报文、云端上报和 App 本地数据追一次进度。尤其留意最后一次上报时间、消息到达顺序和掉线后的补传。",
    sources: ["twins", "can-bus", "delivery-receipt", "ordering", "offline-alert", "overseas-mqtt", "offline", "live-feed"],
    links: [["diagnosis", "还能从哪些记录判断失联原因？"], ["app", "用户看到的进度来自哪份数据？"]],
  },
  {
    id: "fleet", name: "Fleet 调度", prompt: "多台车怎样分工？",
    question: "几台车要在开场前割完不同地块，还共用一个充电位，怎么安排？",
    cue: "先分辨地块归谁、按什么顺序转场和最晚何时离场三个问题。再看低电量或充电位被占用时，原有安排会受到什么影响。",
    sources: ["assignment", "relational-map", "routes", "windows", "rmf", "rmf-reservation", "concurrent-claim", "charging-dock", "night-fleet", "shared-slam"],
    links: [["coverage", "分到一块地后，单车怎样覆盖它？"], ["field", "为什么球场会限制机器进场的时间？"]],
  },
  {
    id: "updates", name: "OTA 升级", prompt: "多个固件怎样更新？",
    question: "一台车有多块控制板，发布一个整机版本要考虑哪些兼容关系？",
    cue: "把范围从一批设备缩小到一台车，再缩小到一块板。分别对照推送分组、组件更新顺序、旧引导程序和重启自检，特别注意失败后能退回哪一层。",
    sources: ["updates", "update-bundle", "boot-compat", "firmware-rollback"],
    links: [["machine", "整机里哪些组件可能拥有独立固件？"], ["cloud", "如何核对目标版本和设备实际版本？"]],
  },
  {
    id: "diagnosis", name: "故障诊断", prompt: "停在半路怎么查？",
    question: "现场只发来一张截图，怎么追到机器停下的那一刻？",
    cue: "试着把 App 异常、服务端请求、设备最后上报和车端记录按时间放在一起。资料分别说明每种记录能回答什么，以及哪些现象还需要在仿真里复现。",
    sources: ["offline-alert", "remote-fleet", "android-trace", "request-trace", "ros-record", "nav-preemption", "simulator"],
    links: [["sense", "这次停车可能由哪种观测触发？"], ["updates", "刚升级过的车辆，哪些版本值得核对？"]],
  },
];

export const mowerPart = id => mowerParts.find(part => part.id === id);
export const mowerNumber = part => String(mowerParts.indexOf(part) + 1).padStart(2, "0");
export const mowerHref = part => part ? mowerPath + "?part=" + part.id : mowerPath;
export const mowerSourceIds = new Set(mowerParts.flatMap(part => part.sources));

// Only explicit links from an upload count. Matching topics alone are too broad.
export function mowerPartsFor(source) {
  return mowerParts.filter(part => part.sources.includes(source.id) ||
    (source.uploaded && source.related.some(([id]) => part.sources.includes(id))));
}

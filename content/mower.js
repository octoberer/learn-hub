// Parts reuse catalog IDs. A reading can appear under several questions.
export const mowerTitle = "一台智能割草机是如何工作的？";
export const mowerPath = "/guides/mower";

export const mowerParts = [
  {
    id: "field", name: "球场作业", prompt: "谁需要它？",
    question: "球场把高草区交给机器人，工作人员的哪些事变了？",
    cue: "工作人员先划出高草区和禁入区，再按球道开放时间安排机器进场。机器人沿规划路线割草，工作人员检查漏割和草面效果，处理机器进不去的边角，并清理刀盘、检查刀片。",
    sources: ["course", "turf-window", "rough-cost", "maintenance", "night-fleet", "ifa-mowers", "windows", "blade-disc"],
    links: [["app", "工作人员如何划出今天要割的区域？"], ["fleet", "一台车赶不上作业窗口怎么办？"]],
  },
  {
    id: "machine", name: "整机构造", prompt: "靠什么割草？",
    question: "从电池到刀片，哪些部件一起完成一次切割？",
    cue: "电池给行走和切割两套驱动供电。车轮电机负责把机器送到下一片草地，切割电机带动刀盘，刀片扫过草尖。刀片磨钝后，切割更费力，同样的电量可能割不完原来的面积。",
    sources: ["mower-blocks", "mower-prototype", "blade-disc", "battery-pack", "motor", "maintenance", "mbse"],
    links: [["drive", "两侧车轮怎样配合转向？"], ["coverage", "刀盘的有效割幅怎样影响路线？"]],
  },
  {
    id: "drive", name: "运动控制", prompt: "怎样转弯？",
    question: "地图上的一个弯，怎么变成左右车轮的不同速度？",
    cue: "差速底盘靠左右轮的速度差转弯。向左转时，右轮走外圈，要比左轮快。控制器从目标车速和转弯半径算出两侧轮速，再根据编码器测到的实际转速纠偏。",
    sources: ["wheel-speeds", "motor", "feedback", "can-bus", "odometry"],
    links: [["location", "轮子在草地上打滑时，位置还能靠什么校正？"], ["sense", "谁会要求底盘减速或停下？"]],
  },
  {
    id: "sense", name: "环境感知", prompt: "前面有障碍吗？",
    question: "车前是高草还是障碍物，传感器能看出什么？",
    cue: "高草和硬障碍都可能让超声波探头收到回波。单次测距只能说明某个方向有反射物。结合探头朝向、连续几帧的轮廓和距离变化，才能更好地判断前方有什么。",
    sources: ["grass-echo", "ultrasonic", "lidar", "collision-zones", "metrics", "vision"],
    links: [["coverage", "障碍物怎样影响原来的割草路径？"], ["diagnosis", "现场看不到障碍，如何回看当时的观测？"]],
  },
  {
    id: "location", name: "定位建图", prompt: "我在哪里？",
    question: "机器怎么知道自己还在作业区内？",
    cue: "机器先把自己的位置和朝向放到作业地图上，再检查车身和刀盘离边界还有多远。RTK 机型可用差分卫星定位，激光机型可用扫描到的环境轮廓和地图匹配。",
    sources: ["positioning", "mower-rtk", "virtual-edge", "lidar", "slam", "transforms", "odometry", "gps-rover"],
    links: [["app", "地图上的边界由谁设定？"], ["coverage", "知道位置后，怎么走遍整个区域？"]],
  },
  {
    id: "coverage", name: "覆盖与回充", prompt: "怎样割完整块地？",
    question: "一块有树、有禁入区的草地，怎样安排割草、掉头和回充？",
    cue: "先从作业区扣掉树池和禁入区，再按有效割幅排出略有重叠的条带，留出掉头空间。电量不足时记下已割到的位置，沿可通行路线回桩，确认充电后再安排剩余区域。",
    sources: ["overlap", "costmap", "work-width", "swath-order", "paths", "charging-dock", "rmf", "rmf-reservation"],
    links: [["machine", "车身宽度和一次能割多宽由什么决定？"], ["fleet", "多台车如何分配不同的作业区？"]],
  },
  {
    id: "app", name: "遥控器与 App", prompt: "怎样下发作业？",
    question: "工作人员画好作业区、按下开始，界面该显示什么？",
    cue: "界面要区分指令送达、车辆开始作业和任务完成。服务器收到请求时可以显示「已发送」，等车端报告执行进度再显示「作业中」。断网时保留上次进度，并标明更新时间。",
    sources: ["work-area", "touch", "delivery-receipt", "ros-action", "ordering", "offline", "network-payload", "xhr-progress"],
    links: [["cloud", "App 和后台看到的进度为什么不一致？"], ["location", "画出的区域如何对应现场位置？"]],
  },
  {
    id: "cloud", name: "设备通信", prompt: "怎样传回进度？",
    question: "云端的进度停在 60%，车也停了吗？",
    cue: "不一定。60% 可能只是云端最后收到的进度。先核对任务编号和上报时间，再对照车端记录，区分机器暂停、通信中断和旧消息晚到这几种情况。",
    sources: ["twins", "can-bus", "delivery-receipt", "ordering", "offline-alert", "overseas-mqtt", "offline", "live-feed"],
    links: [["diagnosis", "还能从哪些记录判断失联原因？"], ["app", "用户看到的进度来自哪份数据？"]],
  },
  {
    id: "fleet", name: "Fleet 调度", prompt: "多台车怎样分工？",
    question: "多台车怎么分工，才能按时交场？",
    cue: "分别算出每台车转场、割草和回站要花的时间，最后一台车回站才能交场。调换地块时，优先缩短最慢那台车的用时。下面假设两台车电量够用，途中不用排队充电。",
    sources: ["assignment", "relational-map", "routes", "windows", "rmf", "rmf-reservation", "concurrent-claim", "charging-dock", "night-fleet", "shared-slam"],
    links: [["coverage", "分到一块地后，单车怎样覆盖它？"], ["field", "为什么球场会限制机器进场的时间？"]],
  },
  {
    id: "updates", name: "OTA 升级", prompt: "多个固件怎样更新？",
    question: "一台车有多块控制板，发布一个整机版本要考虑哪些兼容关系？",
    cue: "先核对每块板的硬件型号、引导程序和目标固件，再检查各板之间的通信协议是否兼容。更新顺序要考虑新旧版本短时共存，也要明确某块板自检失败后，哪些组件需要一起回退。",
    sources: ["updates", "update-bundle", "boot-compat", "firmware-rollback"],
    links: [["machine", "整机里哪些组件可能拥有独立固件？"], ["cloud", "如何核对目标版本和设备实际版本？"]],
  },
  {
    id: "diagnosis", name: "故障诊断", prompt: "停在半路怎么查？",
    question: "现场只发来一张截图，怎么追到机器停下的那一刻？",
    cue: "从截图里的设备编号、任务和时间入手，对齐 App 请求、云端最后一次上报和车端日志。找到停车前最后一条控制指令，再看当时的传感器记录和故障码，判断是主动停车还是通信中断。",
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

// Parts reuse catalog IDs. A reading can appear under several questions.
export const mowerTitle = "一台智能割草机是如何工作的？";
export const mowerPath = "/guides/mower";

export const mowerParts = [
  {
    id: "field", name: "球场作业", prompt: "谁来做什么？",
    question: "机器人接手割草后，球场人员把时间用在哪里？",
    cue: "开工前，工作人员划定作业区和禁入区，按开放时间设置作业时段。机器负责沿路线割草，人员检查漏割、修整边角，并安排设备保养。",
    sources: ["work-area", "course-crew", "blade-disc"],
  },
  {
    id: "machine", name: "整机构造", prompt: "靠什么割草？",
    question: "从电池到刀片，哪些部件一起完成一次切割？",
    cue: "电池同时为行走和切割供电。车轮决定机器从哪里经过，刀盘决定草从哪里被切断。刀刃变钝后，即使路线不变，割草效果和耗电量也会改变。",
    example: [
      ["供电", "电池组供电，管理系统监测电压、电流和温度。"],
      ["行走", "驱动器控制左右轮电机，让底盘沿路线行驶。"],
      ["切割", "切割电机带动刀盘旋转，刀片扫过草面。"],
    ],
    sources: ["mower-blocks", "battery-pack", "motor", "mower-prototype", "blade-disc"],
  },
  {
    id: "drive", name: "运动控制", prompt: "怎样转弯？",
    question: "地图上的一个弯，怎么变成左右车轮的不同速度？",
    cue: "向左转时，右轮走外圈，速度要比左轮快。下面假设轮距为 0.6 米、车身中心速度为 1 米/秒，向左转的角速度为 1 弧度/秒。",
    example: [
      ["左轮目标", "中心速度减去角速度乘半轮距，得到 0.7 米/秒。"],
      ["右轮目标", "中心速度加上同样的差值，得到 1.3 米/秒。"],
      ["测量与纠偏", "若右轮实测为 1.2 米/秒，控制器就按 0.1 米/秒的差值纠偏。"],
    ],
    sources: ["wheel-speeds", "motor", "feedback", "odometry"],
  },
  {
    id: "sense", name: "环境感知", prompt: "前面有障碍吗？",
    question: "车前是高草还是障碍物，传感器能看出什么？",
    cue: "同一朝向的探头报告相同距离，前方可能是草叶，也可能是树干。先看回波能确定什么，再结合其他观测判断。",
    example: [
      ["单次测距", "两次都报 0.5 米，只能确定相应方向存在反射物。"],
      ["连续观测", "多帧轮廓变化可以补充线索，仍不能单凭变化认定是草。"],
      ["作业决策", "类别判断与避障控制分开验证。识别不确定时，不能据此放行。"],
    ],
    sources: ["grass-echo", "ultrasonic", "lidar", "collision-zones"],
  },
  {
    id: "location", name: "定位建图", prompt: "会越界吗？",
    question: "定位点还在作业区内，刀盘就一定没有越界吗？",
    cue: "RTK 机型利用差分卫星定位，激光机型可将扫描轮廓与地图匹配。还要根据车辆位置和朝向，把车身与刀盘轮廓放到同一张地图上检查边界。下面用假设数值说明。",
    example: [
      ["定位点", "车体参考点在边界内侧，距边界 40 厘米。"],
      ["刀盘外缘", "从参考点朝边界垂直量，刀盘伸出 35 厘米，算下来还剩 5 厘米。"],
      ["考虑误差", "若位置可能再向外偏 8 厘米，刀盘就可能越界 3 厘米。"],
    ],
    sources: ["robot-footprint", "positioning", "slam", "transforms", "overlap", "odometry", "shared-slam"],
  },
  {
    id: "coverage", name: "覆盖与回充", prompt: "怎样割完整块地？",
    question: "一块有树的草地怎样割完，低电回桩后从哪里继续？",
    cue: "先从作业区扣掉树池和禁入区，按有效割幅排出略有重叠的条带，并为掉头留出空间。低电时保存已割区域和当前条带的断点，补电后从未完成处续割，最后核对有无漏割。",
    sources: ["work-width", "swath-order", "overlap", "costmap", "charging-dock", "rmf", "rmf-reservation", "concurrent-claim"],
  },
  {
    id: "app", name: "遥控器与 App", prompt: "怎样下发作业？",
    question: "工作人员怎样在 App 里安排一次作业？",
    cue: "先圈定地块，排除禁入区，再核对作业时段和割草要求。下发时记下车辆与任务编号，后续按这两个编号跟踪进度。断网时保留上次确认的进度和更新时间。",
    sources: ["work-area", "touch", "offline", "delivery-receipt", "ros-action", "ordering"],
  },
  {
    id: "cloud", name: "设备通信", prompt: "怎样传回进度？",
    question: "云端的进度停在 60%，车也停了吗？",
    cue: "60% 只说明云端最后确认的进度。以任务 T42 为例，先对齐车端采样和云端接收时间，再看状态能否更新。",
    example: [
      ["车辆暂停", "08:01 收到 T42 的新状态「已暂停」，进度仍为 60%。"],
      ["上报中断", "最后上报在 08:00，08:05 仍无新消息。只知道数据没有更新。"],
      ["旧消息晚到", "08:06 才收到 07:59 的旧版本进度 45%，保留已确认的 60%。"],
    ],
    sources: ["twins", "ordering", "offline-alert", "offline", "live-feed"],
  },
  {
    id: "fleet", name: "Fleet 调度", prompt: "多台车怎样分工？",
    question: "给多台车分工时，哪些限制决定交场时间？",
    cue: "先核对每块地的作业时段和每台车的可用时间，再算转场、割草和回站的用时。最后一台车回站才算交场。下例假设两车电量充足，途中不需要排队充电。",
    sources: ["assignment", "routes", "windows"],
  },
  {
    id: "updates", name: "OTA 升级", prompt: "多个固件怎样更新？",
    question: "一台车有多块控制板，发布一个整机版本要考虑哪些兼容关系？",
    cue: "先核对硬件型号、引导程序和固件依赖，再检查更新过程中会出现的新旧版本组合。假设主控新版兼容两代驱动协议，旧主控只能识别旧驱动。",
    matrix: [
      ["版本组合", "旧驱动", "新驱动"],
      ["旧主控", "当前可用，记录回退版本", "协议不兼容，不能单独回退主控"],
      ["新主控", "可通信，主控自检后再升级驱动", "目标版本，联调通过后确认完成"],
    ],
    sources: ["updates", "boot-compat", "update-bundle", "firmware-rollback"],
  },
  {
    id: "diagnosis", name: "故障诊断", prompt: "停在半路怎么查？",
    question: "现场只发来一张截图，怎么追到机器停下的那一刻？",
    cue: "从截图中取出设备号、任务号和时间范围，把 App 请求、云端上报与车端记录放在同一时间轴上。下面追踪 2 号车的任务 T42。",
    example: [
      ["08:12:04　App", "按任务号找到请求记录，确认没有从该界面发出暂停指令。"],
      ["08:12:07　云端", "最后上报停在 60%。仅凭这一条，无法区分断联和停车。"],
      ["08:12:09　车端", "回放发现避障触发，随后轮速降至零。由此确认车辆确实停下。"],
    ],
    sources: ["request-trace", "offline-alert", "remote-fleet", "ros-record", "android-trace"],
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

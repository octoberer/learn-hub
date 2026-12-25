// Map entries describe a scope. Their article selections are independent of narrower topics.
export const mowerTitle = "一台智能割草机是如何工作的？";
export const mowerPath = "/guides/mower";

export const mowerParts = [
  {
    id: "field", name: "球场作业", scope: "划区 · 排班 · 验收",
    summary: "球场按草坪养护要求划分地块，再把割草排进开放前的空档。机器能接手哪些工作、谁来修整边角、怎样验收草面，都会影响人员安排。",
    sources: ["work-area", "course-crew", "blade-disc"],
  },
  {
    id: "machine", name: "整机构造", scope: "布局 · 供电 · 切割",
    summary: "从车架和轮组可以看出机器怎样承重、行走，刀盘的位置决定切割范围。再沿着电源线和信号线看，能找到电池、驱动器、传感器和主控之间的连接。",
    sources: ["mower-blocks", "battery-pack", "motor", "mower-prototype", "blade-disc"],
  },
  {
    id: "drive", name: "运动控制", scope: "轮速 · 转向 · 纠偏",
    summary: "路线给出车辆该往哪里走。底盘把行驶速度和转向要求换成轮速，再根据车轮反馈调整输出。要判断车辆有没有沿路线走，还得看实际位移。",
    sources: ["wheel-speeds", "motor", "feedback", "odometry"],
  },
  {
    id: "sense", name: "环境感知", scope: "测距 · 识别 · 避障",
    summary: "车前有什么、离车多远、是否挡住去路，需要不同的判断。传感器提供观测，车端结合车身轮廓和行驶方向决定如何响应。",
    sources: ["grass-echo", "ultrasonic", "lidar", "collision-zones"],
  },
  {
    id: "location", name: "定位建图", scope: "定位 · 地图 · 边界",
    summary: "地图记录作业区、禁入区和环境特征。定位给出机器的位置和朝向，车身、刀盘和其他车辆都要放到同一坐标系里，才能核对各自的作业范围。",
    sources: ["robot-footprint", "positioning", "slam", "transforms", "overlap", "odometry", "shared-slam"],
  },
  {
    id: "coverage", name: "覆盖与回充", scope: "割幅 · 回桩 · 续割",
    summary: "割幅和掉头空间决定一块地要怎样来回割。电量不足时，车辆还要找到可用的充电位，完成对接，并在补电后接着处理剩余区域。",
    sources: ["work-width", "swath-order", "overlap", "costmap", "charging-dock", "rmf", "rmf-reservation", "concurrent-claim"],
  },
  {
    id: "app", name: "遥控器与 App", scope: "设置 · 下发 · 反馈",
    summary: "现场人员用遥控器或 App 选择车辆、设置作业范围、下发任务。作业过程中，界面还要让人看清车辆的执行状态和数据的更新时间。",
    sources: ["work-area", "touch", "offline", "delivery-receipt", "ros-action", "ordering"],
  },
  {
    id: "cloud", name: "设备通信", scope: "指令 · 状态 · 同步",
    summary: "任务和设置从平台发往车辆，执行状态和进度沿反方向传回。设备号、任务号、版本和时间能帮助双方在断网重连后核对记录。",
    sources: ["twins", "ordering", "offline-alert", "offline", "live-feed"],
  },
  {
    id: "fleet", name: "Fleet 调度", scope: "分配 · 路线 · 时段",
    summary: "车队要决定每块地由谁割、以什么顺序割。车辆各自的位置、可用时间和地块开放时段不同，分工会同时改变总路程和最后一台车的回站时间。",
    sources: ["assignment", "routes", "windows"],
  },
  {
    id: "updates", name: "OTA 升级", scope: "兼容 · 发布 · 回退",
    summary: "一台车上有多块控制板，一个车队里又有不同硬件批次。升级时要核对版本组合、选择发布批次，并跟踪重启、自检和回退结果。",
    sources: ["updates", "boot-compat", "update-bundle", "firmware-rollback"],
  },
  {
    id: "diagnosis", name: "故障诊断", scope: "告警 · 日志 · 回放",
    summary: "同一条异常提示可能来自车辆、网络或操作界面。排查时先界定受影响的设备和时段，再用请求记录、车端日志和现场现象相互印证。",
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

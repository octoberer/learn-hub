export const products = [
  { id: "fleet", name: "Fleet 多机调度", icon: "branch",
    description: "围绕球场作业、任务分配、转场路线和作业时间窗，查看与多机协作有关的资料。" },
  { id: "rtk", name: "RTK 版", icon: "satellite",
    description: "围绕日本市场的现场使用和售后，查找卫星定位、App 离线数据、设备上报和固件升级资料。" },
  { id: "laser", name: "激光版", icon: "scan",
    description: "围绕欧美机型的感知与导航，查找激光测距、定位建图和障碍物表示的资料。视觉检测属于未来探索。" },
];

export const groups = [
  { name: "球场与设备", entries: [
    ["industry", "行业与商业认知"], ["computing", "计算机科学"],
    ["iot", "通信与物联网"], ["embedded", "电子与嵌入式"],
  ] },
  { name: "环境与单机", entries: [
    ["geometry", "空间计算与地理信息"], ["perception", "定位与环境感知"],
    ["robotics", "机器人学"], ["vision", "人工智能"],
  ] },
  { name: "任务与车队", entries: [
    ["architecture", "软件工程与架构"], ["scheduling", "运筹学与智能调度"],
    ["distributed", "分布式系统与云计算"], ["simulation", "仿真与数字孪生"],
  ] },
  { name: "基础学科", entries: [
    ["algebra", "线性代数"], ["statistics", "概率与统计"], ["graphs", "图论"],
    ["operations", "运筹学"], ["control", "控制论"], ["systems", "系统工程"],
    ["coding", "信息论与编码"], ["interaction", "人机交互"],
  ] },
];
export const topics = groups.flatMap(group => group.entries.map(([id, name]) => ({ id, name, group: group.name })));
export const sections = [...products, ...topics];

// Slugs are permanent. Existing uploads store these IDs in order, with the primary topic first.
export const products = [
  { id: "fleet", name: "Fleet 多机调度", icon: "branch",
    description: "了解球场作业、车辆分工、转场路线和作业时间窗。" },
  { id: "rtk", name: "RTK 版", icon: "satellite",
    description: "查找日本市场的卫星定位、App 离线数据、设备上报和固件升级资料。" },
  { id: "laser", name: "激光版", icon: "scan",
    description: "查找激光测距、定位建图与障碍物表示资料。视觉检测属于未来探索。" },
];

export const dimensions = [
  { id: "business", name: "业务领域", icon: "business", description: "从客户的养护场景出发，了解产品、作业流程和设备服务。" },
  { id: "engineering", name: "专业技术", icon: "engineering", description: "按研发方向查找工程实践、技术文档和开源项目。" },
  { id: "foundations", name: "基础学科", icon: "foundations", description: "从数学、计算机科学和工程原理理解不同技术之间的联系。" },
  { id: "exploration", name: "技术探索", icon: "exploration", description: "关注新技术、研究与实验项目，也可以分享与当前产品无关的发现。" },
];

function group(dimension, entries, family = "") {
  return entries.map(([id, name, directions, relatedTopic]) => ({
    id, name, dimension, family, directions: directions.split("|"), relatedTopic,
  }));
}

export const topics = [
  ...group("business", [
    ["industry", "行业与市场", "割草机器人行业|园林养护行业|高尔夫行业|海外市场|竞争产品|行业标准与认证"],
    ["customers", "客户与作业场景", "高尔夫球场高草区|大型商业草坪|园林养护企业|场地运营方|经销商|现场工作人员"],
    ["solutions", "产品形态与能力", "RTK 版割草机|激光版割草机|遥控器与 App|Fleet 平台|设备管理平台|OTA 平台"],
    ["fieldwork", "作业与运营", "场地勘测|地图建立|区域划分|作业规划|多机分工|覆盖割草|回充|异常处理|人工接管"],
    ["lifecycle", "设备全生命周期", "生产与烧录|设备交付|安装调试|日常使用|版本升级|故障诊断|售后维护"],
    ["services", "商业模式与服务", "设备销售|经销商体系|作业服务|设备租赁|运营成本|投资回报|服务规模化"],
  ]),
  ...group("engineering", [
    ["android", "Android 开发", "编程语言|Android 系统原理|UI 与交互|应用架构|数据流与状态管理|数据存储|并发与异步|网络与通信|设备交互|性能优化|稳定性与诊断|工程化|测试"],
    ["web", "Web 前端开发", "Web 基础|编程语言|浏览器原理|前端框架|前端架构|数据流与状态管理|数据存储|网络与实时通信|图形与可视化|地图应用开发|性能优化|前端工程化|前端安全|测试"],
    ["backend", "后端开发", "编程语言与运行时|操作系统与服务端|数据建模|数据库|接口设计|缓存|消息系统|并发与异步|分布式系统|服务架构|数据处理|认证与权限|性能与可靠性|可观测性"],
    ["robot-software", "机器人软件", "C++ 与 Linux|ROS 与 ROS 2|节点通信|生命周期|状态机|行为树|任务执行|实时性"],
    ["embedded", "嵌入式开发", "MCU|RTOS|驱动|中断|内存管理|Bootloader|固件升级|烧录"],
    ["hardware", "硬件与电子", "数字电路|模拟电路|PCB|电源管理|电机驱动|传感器|电磁兼容"],
    ["mechanical", "机械与结构", "机械设计|运动机构|底盘|传动系统|刀盘|材料|结构可靠性"],
    ["iot", "通信与物联网", "CAN 总线|串行通信|TCP/IP 与 UDP|MQTT|设备连接|设备孪生|远程诊断|OTA"],
    ["geometry", "空间计算与 GIS", "坐标系统|坐标转换|计算几何|空间索引|地图数据|区域运算|地图编辑"],
    ["perception", "定位、感知与导航", "GNSS 与 RTK|IMU|激光雷达|点云|SLAM|传感器融合|路径规划|避障"],
    ["scheduling", "多机协同与调度", "任务建模|车辆分配|路径优化|时间窗|资源约束|多机冲突|动态重调度|能源管理"],
    ["simulation", "仿真与数字孪生", "机器人仿真|物理仿真|虚拟场景|合成数据|虚实迁移|数字孪生", "world-models"],
    ["testing", "测试与质量工程", "软件测试基础|程序与系统基础|接口测试|数据库测试|自动化测试|性能测试|移动端测试|物联网测试|机器人测试|问题诊断|质量工程"],
    ["devops", "DevOps 与基础设施", "Git|CI/CD|容器与编排|环境管理|自动化发布|云计算|边缘服务|可观测性|可靠性工程"],
    ["architecture", "软件工程与系统架构", "代码质量与重构|设计模式|技术债|系统架构|领域建模|建模与设计|信息安全|AI 辅助工程"],
  ]),
  ...group("foundations", [
    ["discrete", "离散数学", "集合与逻辑|关系|组合数学"],
    ["algebra", "线性代数", "矩阵与向量|空间变换|特征值"],
    ["calculus", "微积分", "微分|积分|多元函数"],
    ["statistics", "概率与统计", "概率分布|统计推断|贝叶斯方法|统计指标"],
    ["numerical", "数值计算", "数值逼近|误差分析|数值求解"],
    ["graphs", "图论", "图结构与连通性|最短路径|网络流"],
  ], "数学基础"),
  ...group("foundations", [
    ["computing", "计算机科学导论", "计算理论|计算机系统概论|跨领域基础"],
    ["algorithms", "数据结构与算法", "线性结构|树与图|哈希|排序与搜索|动态规划|复杂度"],
    ["organization", "计算机组成原理", "CPU|内存|指令|总线"],
    ["os", "操作系统", "进程与线程|调度|内存管理|文件系统"],
    ["networks", "计算机网络", "网络分层|传输协议|路由|可靠传输"],
    ["databases", "数据库原理", "关系模型|事务|索引|并发控制"],
    ["languages", "编程语言原理", "类型系统|编译与解释|运行时"],
    ["distributed", "分布式系统原理", "一致性|共识|时钟与顺序|容错"],
    ["coding", "信息论与编码", "信息量|压缩|编码|信道"],
  ], "计算机科学"),
  ...group("foundations", [
    ["physics", "电子与物理", "电磁学|电路|力学|运动学|光学"],
    ["control", "控制理论", "反馈控制|PID|稳定性|状态估计"],
    ["operations", "运筹学与优化", "线性规划|整数规划|组合优化|约束建模"],
    ["robotics", "机器人学", "运动学|动力学|定位|规划"],
    ["vision", "人工智能基础", "机器学习|神经网络|深度学习|强化学习|模型评估"],
    ["systems", "系统科学与系统工程", "系统边界|复杂系统|系统建模|可靠性"],
    ["interaction", "人机交互", "认知心理|交互设计|信息架构|可用性"],
  ], "科学与工程"),
  ...group("exploration", [
    ["agents", "大语言模型与 AI Agent", "大语言模型|RAG|MCP|工具调用|多智能体"],
    ["ai-dev", "AI 辅助研发", "Coding Agent|自动化代码审查|智能测试|上下文管理"],
    ["computer-vision", "计算机视觉", "目标检测|语义分割|深度估计|视觉定位"],
    ["embodied", "具身智能", "VLA|模仿学习|机器人基础模型"],
    ["world-models", "世界模型与生成式仿真", "世界模型|生成式仿真|场景生成", "simulation"],
    ["autonomy", "自主导航与智能决策", "学习型规划|自适应控制|强化学习"],
    ["swarm", "群体智能", "多智能体协同|分布式决策|群体优化"],
    ["edge-ai", "边缘智能", "端侧推理|模型压缩|异构计算"],
    ["sensors", "先进传感与通信", "多模态传感|新型雷达|新型定位与通信"],
    ["open-exploration", "开放探索", "新语言|新框架|新架构|开源项目|前沿研究"],
  ]),
];

// Used when browsing and when choosing the primary subject during upload.
export const topicScope = {
  customers: "球场和养护团队面对什么限制，现场人员怎样分工。",
  solutions: "产品具备哪些能力，适合哪些场景。团队自己的实施方案放在「内部解决方案」。",
  fieldwork: "现场从勘测、划区、排班到验收和异常处理的工作流程。",
  services: "设备采购、租赁与作业服务如何计费，怎样核算投入和运营成本。",
  computing: "计算理论、计算机系统概览和跨领域的基础知识。",
  robotics: "用运动学、动力学与定位原理解释机器人如何运动和估计自身位置。",
  scheduling: "研究多台车如何分配任务、安排时间窗、共享资源和处理冲突。",
  perception: "单机如何定位、感知环境、规划路径和避障。",
  architecture: "工程实践中的系统边界、职责分工、质量控制与研发流程。",
  "ai-dev": "如何使用和验证编程助手、自动审查与智能测试工具。",
  "open-exploration": "尚无合适专业归属的新技术试验。已有明确归属的基础教程放入相应专业。",
};

export const recent = {
  id: "recent", name: "最新精选", icon: "history",
  description: "按收录周查找新技术和工程实践。所选范围内的文章按原文发布日期从新到旧排列。",
};
export const community = {
  id: "community", name: "社区热门", icon: "trend",
  description: "每周精选中外社区的近期热门文章和经典实践。原站收藏、点赞、赞同和帖子得分分别展示。「质量」筛选依据站内评价。",
};
export const sections = [...products, ...dimensions, ...topics, recent, community];
export const topicById = id => topics.find(t => t.id === id);
export const dimensionById = id => dimensions.find(d => d.id === id);
export const topicsOf = id => topics.filter(t => t.dimension === id);

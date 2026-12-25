// Teaching cases. These events are independent of the team's production protocols.
export function chargingSteps(noCurrent) {
  const arrival = [
    {
      time: "07:00", event: "1 号车预约成功", first: "前往 R 站", second: "作业中", owner: 1,
      why: "1 号车还在路上，调度端已为它[预约充电位](/sources/rmf-reservation)。其他车辆需要等这个位置释放后才能使用。",
    },
    {
      time: "07:01", event: "2 号车申请回充", first: "前往 R 站", second: "排队中", owner: 1,
      why: "2 号车也需要回充。R 站已有预约，调度端让它[在等待区排队](/sources/rmf-reservation)，避免两台车同时进桩。",
    },
    {
      time: "07:03", event: "1 号车到达预备点", first: "准备对接", second: "排队中", owner: 1,
      why: "导航已经到达[桩前的预备点](/sources/charging-dock)。接下来由车端对准充电桩，此时还没有对接反馈。",
    },
    {
      time: "07:04", event: "车端确认对接", first: "已对接", second: "排队中", owner: 1,
      why: "对接检测已经通过。还要等待[车端确认正在充电](/sources/charging-dock)，此时界面只能显示「已对接」。",
    },
  ];
  return arrival.concat(noCurrent ? [
    {
      time: "07:05", event: "未收到充电反馈", first: "充电待确认", second: "排队中", owner: 1, warning: true,
      why: "已经对接，却还没有收到[充电状态反馈](/sources/charging-dock)。可能尚未供电，也可能消息还在路上。1 号车仍在桩位，调度端保留占用，不能放行 2 号车。",
    },
    {
      time: "07:06", event: "等待超时，通知检查", first: "等待检查", second: "排队中", owner: 1, warning: true,
      why: "本例等待两分钟后提示人工检查。超时不会自动[释放充电位](/sources/rmf-reservation)，必须先确认 1 号车离开且充电位可用。",
    },
  ] : [
    {
      time: "07:05", event: "车端确认开始充电", first: "充电中", second: "排队中", owner: 1, charging: true,
      why: "[车端报告充电已经开始](/sources/charging-dock)，界面现在可以显示「充电中」。2 号车继续等待，直到前车离桩并释放占用。",
    },
    {
      time: "07:35", event: "1 号车离桩并释放", first: "已离桩", second: "获准进桩", owner: 2,
      why: "1 号车完成充电并离开。调度端[收到释放确认](/sources/rmf-reservation)后，才把 R 站分给排在首位的 2 号车。",
    },
  ]);
}

const progress = { task: "T42", version: 3, state: "作业中", percent: 60 };
const delayed = {
  current: { task: "T42", version: 4, state: "作业中", percent: 75 },
  stale: { task: "T42", version: 2, state: "作业中", percent: 15 },
  other: { task: "T41", version: 9, state: "已完成", percent: 100 },
};

export function feedbackSteps(mode) {
  const frames = [
    {
      time: "08:00:00", event: "服务端收到请求", sender: "调度服务", task: "T42",
      state: "已发送", why: "[服务端确认收到请求](/sources/delivery-receipt)，车辆可能还没收到指令。此时无法判断车有没有开工。",
    },
    {
      time: "08:00:02", event: "车端接受任务", sender: "2 号车", task: "T42", version: 1,
      state: "已接单", why: "2 号车接受了 T42，但它可能还在做准备。[接单回执](/sources/ros-action)只能说明车辆愿意执行这次任务。",
    },
    {
      time: "08:03:00", event: "首次执行反馈", sender: "2 号车", task: "T42", version: 2,
      state: "作业中", percent: 15, why: "[车端的执行反馈](/sources/ros-action)表明 T42 已经开始割草，并给出了进度。这时 App 可以从「已接单」更新为「作业中」。",
    },
    {
      time: "08:12:07", event: "进度更新到 60%", sender: "2 号车", ...progress,
      why: "任务号仍是 T42，版本从 2 增至 3。App 采用这次进度，接下来只接收[同一任务的更新版本](/sources/ordering)。",
    },
  ];
  if (mode === "waiting") {
    const accepted = frames[1];
    return [...frames.slice(0, 2), {
      ...accepted, time: "08:03:00", sender: "App", event: "仍未收到开工反馈",
      confirmedAt: accepted.time, waiting: true, warning: true,
      why: "距离接单已经过去 2 分 58 秒。App 只有[接单回执](/sources/ros-action)，应保留「已接单」并提示等待开工反馈。此时可以查询 T42 的执行状态，不能据此判定已经开工或启动失败。",
    }];
  }
  const message = delayed[mode];
  const last = frames.at(-1);
  const reason = message.task !== last.task ? "上一轮任务" : message.version <= last.version ? "旧版本重发" : "";
  const event = reason || "进度更新到 75%";
  const why = reason === "上一轮任务"
    ? "这条完成消息属于 T41。即使版本号更大，也不能结束当前任务 T42。先核对任务号，再比较[消息版本](/sources/ordering)。"
    : reason ? "T42 的第 2 版晚于第 3 版到达。App 按[版本号判断消息新旧](/sources/ordering)，仍保留 60%，避免进度倒退。"
    : "任务号仍是 T42，且[消息版本号](/sources/ordering)从 3 增至 4。App 采用这次反馈，把进度从 60% 更新到 75%。";
  return [...frames, {
    ...(reason ? last : message), time: "08:14:00", sender: "2 号车", event, why, message, warning: !!reason,
    confirmedAt: reason ? last.time : "08:14:00",
  }];
}

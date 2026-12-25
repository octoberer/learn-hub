// Teaching cases. These events are independent of the team's production protocols.
export function chargingSteps(noCurrent) {
  const arrival = [
    {
      time: "07:00", event: "1 号车预约成功", source: "rmf-reservation", first: "前往 R 站", second: "作业中", owner: 1,
      why: "调度端把充电位留给 1 号车。车还在路上，其他车辆已经不能占用这个预约。",
    },
    {
      time: "07:01", event: "2 号车申请回充", source: "rmf-reservation", first: "前往 R 站", second: "排队中", owner: 1,
      why: "2 号车也需要回充。调度端看到已有预约，把它安排在等待区，避免两台车一起挤向充电位。",
    },
    {
      time: "07:03", event: "1 号车到达预备点", source: "charging-dock", first: "准备对接", second: "排队中", owner: 1,
      why: "导航已经到达桩前的预备点。接下来由车端对准充电桩，此时还没有对接反馈。",
    },
    {
      time: "07:04", event: "车端确认对接", source: "charging-dock", first: "已对接", second: "排队中", owner: 1,
      why: "对接检测已经通过。还要等待车端确认正在充电，此时界面只能显示「已对接」。",
    },
  ];
  return arrival.concat(noCurrent ? [
    {
      time: "07:05", event: "未收到充电反馈", source: "charging-dock", first: "充电待确认", second: "排队中", owner: 1, warning: true,
      why: "可能尚未供电，也可能反馈还没到。1 号车仍在桩位，调度端保留占用，不能放行 2 号车。",
    },
    {
      time: "07:06", event: "等待超时，通知检查", source: "rmf-reservation", first: "等待检查", second: "排队中", owner: 1, warning: true,
      why: "本例等待两分钟后提示人工检查。超时不会自动释放充电位，必须先确认 1 号车离开且充电位可用。",
    },
  ] : [
    {
      time: "07:05", event: "车端确认开始充电", source: "charging-dock", first: "充电中", second: "排队中", owner: 1, charging: true,
      why: "车端报告充电已经开始，界面现在可以显示「充电中」。2 号车继续等待，直到前车离桩并释放占用。",
    },
    {
      time: "07:35", event: "1 号车离桩并释放", source: "rmf-reservation", first: "已离桩", second: "获准进桩", owner: 2,
      why: "1 号车完成充电并离开。调度端收到释放确认后，才把 R 站分给排在首位的 2 号车。",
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
      time: "08:00:00", event: "服务端收到请求", source: "delivery-receipt", sender: "调度服务", task: "T42",
      state: "已发送", why: "服务端确认收到请求，车辆可能还没收到指令。此时无法判断车有没有开工。",
    },
    {
      time: "08:00:02", event: "车端接受任务", source: "ros-action", sender: "2 号车", task: "T42", version: 1,
      state: "已接单", why: "2 号车接受了 T42，但它可能还在做准备。接单回执只能说明车辆愿意执行这次任务。",
    },
    {
      time: "08:03:00", event: "首次执行反馈", source: "ros-action", sender: "2 号车", task: "T42", version: 2,
      state: "作业中", percent: 15, why: "车端明确报告 T42 已经开始割草，并给出进度。现在才有依据把 App 从「已接单」更新为「作业中」。",
    },
    {
      time: "08:12:07", event: "进度更新到 60%", source: "ordering", sender: "2 号车", ...progress,
      why: "任务号仍是 T42，版本从 2 增至 3。App 采用这次进度，接下来只接收同一任务的更新版本。",
    },
  ];
  const message = delayed[mode];
  const last = frames.at(-1);
  const reason = message.task !== last.task ? "上一轮任务" : message.version <= last.version ? "旧版本重发" : "";
  const event = reason || "进度更新到 75%";
  const why = reason === "上一轮任务"
    ? "这条完成消息属于 T41。即使版本号更大，也不能结束当前任务 T42。先核对任务号，再比较版本。"
    : reason ? "T42 的第 2 版比已显示的第 3 版旧。虽然这条消息后到，App 仍保留 60%，避免进度倒退。"
    : "同一任务的第 4 版比第 3 版新，更新到 75%。换成旧消息，看看 App 应该保留哪个进度。";
  return [...frames, {
    ...(reason ? last : message), time: "08:14:00", sender: "2 号车", event, source: "ordering", why, message, warning: !!reason,
  }];
}

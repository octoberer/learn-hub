const source = "https://github.com/pmndrs/zustand/blob/v5.0.11/src/vanilla.ts";

export const worlds = [{
  id: "zustand",
  project: "Zustand",
  title: "状态中枢",
  version: "v5.0.11",
  time: "约 12 分钟",
  goal: "沿着一个计数器读懂 Store 怎样保存状态、通知监听器，以及如何解除订阅。",
  nodes: [
    { id: "call", name: "调用方", detail: "发起读写" },
    { id: "store", name: "Store", detail: "保存当前状态" },
    { id: "listener", name: "监听器", detail: "收到状态变化" },
    { id: "view", name: "观测面板", detail: "展示最新记录" },
  ],
  resources: [
    { label: "createStore 官方文档", href: "https://zustand.docs.pmnd.rs/reference/apis/create-store" },
    { label: "vanilla.ts 完整源码", href: source },
  ],
  levels: [
    {
      id: "read",
      title: "找到状态的源头",
      goal: "辨认 Store 的当前值和之前保存下来的读数。",
      entry: "先看 getState 的实现，再往上看 setState 更新 state 的位置。",
      source: { label: "打开 state 写入与 getState 的源码", href: source + "#L62-L75" },
      setup: "在 count 为 0 时先读一次并保存读数。将 count 加 1 后，再读一次。",
      question: "两次读取分别拿到什么？",
      options: [
        { id: "1/1", label: "先前读数是 1，新读数也是 1" },
        { id: "0/1", label: "先前读数是 0，新读数是 1" },
        { id: "0/0", label: "先前读数是 0，新读数也是 0" },
      ],
      explanation: "getState 读取调用时的 Store 状态。这个实验保存的是数字，所以先前记录下来的 0 会保留。",
    },
    {
      id: "notify",
      title: "追踪一次更新",
      goal: "从代码中找出 Store 更新与监听器通知的先后顺序。",
      entry: "对照 state 的赋值与 listeners.forEach，找出这两行的执行顺序。",
      source: { label: "打开 setState 的通知源码", href: source + "#L66-L73" },
      setup: "先注册监听器，再把 count 从 0 改到 1。监听器收到通知时，会当场调用 getState 读取 Store。",
      question: "监听器在回调里会读到什么？",
      options: [
        { id: "0", label: "读到 0，因为通知先于状态更新" },
        { id: "1", label: "读到 1，因为通知时状态已更新" },
        { id: "silent", label: "收不到通知，得等调用方再读一次" },
      ],
      explanation: "源码先保存新状态，再遍历监听器。监听器还能拿到更新前后的状态，用来比较发生了什么。",
    },
    {
      id: "detach",
      title: "断开一条订阅",
      goal: "解释为什么 Store 仍在更新，观测面板却停在上一次收到的值。",
      entry: "看 subscribe 返回的函数。调用它以后，再沿着 setState 找到通知循环。",
      source: { label: "打开 subscribe 与取消订阅的源码", href: source + "#L75-L84" },
      setup: "观测面板订阅 Store。第一次更新把 count 改到 1。随后取消订阅，再把 count 改到 2。",
      question: "第二次更新后，Store 和观测面板各是多少？",
      options: [
        { id: "2/2", label: "Store 是 2，面板也是 2" },
        { id: "1/1", label: "Store 是 1，面板也是 1" },
        { id: "2/1", label: "Store 是 2，面板停在 1" },
      ],
      explanation: "取消订阅会移除这个监听器。之后 Store 仍接收写入，面板只保留上次通知的值。主动调用 getState 可以读到现在的值。",
    },
  ],
}];

export const worldPath = (world, level) => "/worlds/" + world.id + (level ? "/" + level.id : "");
export const levelKey = (world, level) => world.id + "/" + level.id;
export const levelDone = (progress, world, level) => Boolean(progress.learning?.[levelKey(world, level)]);

export function worldProgress(world, progress) {
  return world.levels.filter((level) => levelDone(progress, world, level)).length;
}

export function levelUnlocked(world, level, progress) {
  const index = world.levels.indexOf(level);
  return levelDone(progress, world, level) || index === 0 || levelDone(progress, world, world.levels[index - 1]);
}

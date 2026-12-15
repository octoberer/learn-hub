import { createStore } from "zustand/vanilla";

export function runZustand(level) {
  const store = createStore(() => ({ count: 0 }));
  const trace = [];
  function add(node, text) {
    trace.push({ node, text });
  }

  function increment() {
    add("call", "调用 setState，请求把 count 加 1。");
    const afterCall = trace.length;
    store.setState(({ count }) => ({ count: count + 1 }));
    if (trace.length === afterCall) {
      add("store", `写入结束，Store 的 count 为 ${store.getState().count}。`);
    }
  }

  if (level === "read") {
    const before = store.getState().count;
    add("store", `第一次调用 getState，保存读数 ${before}。`);
    increment();
    const after = store.getState().count;
    add("view", `再次读取，面板对照两次读数 ${before} 和 ${after}。`);
    return {
      trace, answer: `${before}/${after}`,
      results: [["先前读数", before], ["新读数", after]],
    };
  }

  let displayed = store.getState().count;
  let readInsideListener;
  const unsubscribe = store.subscribe(({ count }, previous) => {
    readInsideListener = store.getState().count;
    add("store", `回调读取到 Store 为 ${readInsideListener}，确认新值已写入。`);
    add("listener", `监听器收到 ${previous.count} 到 ${count} 的状态变化。`);
    displayed = count;
    add("view", `面板把显示值更新为 ${displayed}。`);
  });
  add("listener", "面板已经注册监听器，等待下一次状态变化。");
  increment();
  unsubscribe();

  if (level === "notify") {
    return {
      trace, answer: readInsideListener === undefined ? "silent" : String(readInsideListener),
      results: [["回调中的读数", readInsideListener ?? "未触发"], ["面板最后收到", displayed]],
    };
  }

  add("listener", "调用取消订阅函数，移除这个监听器。");
  increment();
  const current = store.getState().count;
  add("view", `第二次更新结束，Store 为 ${current}，面板仍显示 ${displayed}。`);
  return { trace, answer: `${current}/${displayed}`, results: [["Store 当前值", current], ["面板最后收到", displayed]] };
}

import { previousKey, previousNotes, readRecords, recordKey } from "./records.js";
import { validateChanges } from "./record-changes.js";

// Local storage holds recent opens and unsent edits only. Never copy downloaded
// notes into local storage. One key per document keeps unrelated tabs independent.
export function personalSync(account, publish) {
  const historyKey = recordKey(account);
  const prefix = "learn-hub.pending.v1." + account + ".";
  const drafts = new Map();
  const encoder = new TextEncoder();
  let history = {}, archive = [], cloud = new Map();
  let active = true, ready = false, busy = false, refresh = true;
  let error = "", localWarning = "", retryTimer, saveTimer, retries = 0;

  function store(id, draft) {
    const previous = drafts.get(id);
    const empty = !("saved" in draft || "note" in draft);
    if (empty) drafts.delete(id);
    else drafts.set(id, draft);
    try {
      if (empty) {
        // An outstanding request must never discard a newer draft from another tab.
        if (localStorage.getItem(prefix + id) === JSON.stringify(previous)) localStorage.removeItem(prefix + id);
      } else localStorage.setItem(prefix + id, JSON.stringify(draft));
    } catch {
      localWarning = "无法暂存草稿，请等同步完成再离开。";
    }
  }

  function loadDevice() {
    try {
      const old = readRecords(localStorage.getItem(historyKey));
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        const id = key.slice(prefix.length);
        try {
          const draft = JSON.parse(localStorage.getItem(key));
          validateChanges([{ ...draft, id }]);
          drafts.set(id, draft);
        } catch {
          localWarning = "部分本机草稿无法读取，已保留原始记录。";
        }
      }
      for (const [id, record] of Object.entries(old)) {
        if (record.opened) history[id] = { opened: record.opened };
        if (drafts.has(id) || (!record.saved && !record.note)) continue;
        const draft = {};
        if (record.saved) Object.assign(draft, { saved: true, importSaved: true });
        if (record.note) Object.assign(draft, { note: record.note, revision: 0 });
        try {
          validateChanges([{ ...draft, id }]);
          store(id, draft);
        } catch {
          localWarning = "部分旧记录格式有误，已保留在原浏览器。";
        }
      }
      // Only retire the v1 fields after their copies are durable.
      if (!localWarning && Object.keys(old).length) localStorage.setItem(historyKey, JSON.stringify(history));
      archive = previousNotes(localStorage.getItem(previousKey(account)));
    } catch {
      localWarning = "部分本机记录无法读取，请保留原浏览器中的数据。";
    }
  }

  function conflict(id, draft) {
    const current = cloud.get(id);
    return ready && "note" in draft && draft.revision !== (current?.revision ?? 0) &&
      draft.note !== (current?.note ?? "");
  }

  function render() {
    if (!active) return;
    const records = { ...history }, conflicts = {}, pending = {};
    for (const [id, item] of cloud) records[id] = { ...records[id], ...item };
    for (const [id, draft] of drafts) {
      records[id] = { ...records[id], ...draft };
      if (conflict(id, draft)) conflicts[id] = cloud.get(id)?.note ?? "";
      else pending[id] = true;
    }
    publish({ records, archive, ready, conflicts, pending, error, localWarning });
  }

  function batch() {
    const items = [];
    let bytes = 2;
    for (const [id, draft] of drafts) {
      const item = { ...draft, id };
      if (conflict(id, draft)) {
        delete item.note;
        delete item.revision;
        if (!("saved" in item)) continue;
      }
      bytes += encoder.encode(JSON.stringify(item)).length + 1;
      if (items.length === 100 || bytes > 64000) break;
      items.push(item);
    }
    return items;
  }

  function acknowledge(sent, { conflicts = [], missing = [] }) {
    for (const item of sent) {
      const draft = { ...drafts.get(item.id) };
      if (missing.includes(item.id)) {
        // Keep the device copy for export, without blocking other documents.
        drafts.delete(item.id);
        archive = [...archive, { label: "已移除资料 · " + item.id, text: draft.note || "已收藏" }];
        continue;
      }
      if ("saved" in item && draft.saved === item.saved && draft.importSaved === item.importSaved) {
        delete draft.saved;
        delete draft.importSaved;
      }
      if ("note" in item && !conflicts.includes(item.id) && draft.revision === item.revision) {
        if (draft.note === item.note) {
          delete draft.note;
          delete draft.revision;
        } else {
          // The user kept typing while this particular save was in flight.
          draft.revision = cloud.get(item.id)?.revision ?? 0;
        }
      }
      store(item.id, draft);
    }
  }

  async function sync() {
    if (!active || busy) return;
    clearTimeout(retryTimer);
    const sent = ready ? batch() : [];
    if (!sent.length && !refresh) return;
    busy = true;
    refresh = false;
    try {
      const headers = { "X-Learn-Hub-Account": account };
      const response = await fetch("/api/records", {
        cache: "no-store", signal: AbortSignal.timeout(20000),
        ...(sent.length ? {
          method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(sent), keepalive: true,
        } : { headers }),
      });
      const data = await response.json();
      if (!active) return;
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error(data.error);
      cloud = new Map(data.records.map(item => [item.id, item]));
      ready = true;
      acknowledge(sent, data);
      retries = 0;
      error = "";
    } catch (e) {
      if (!active) return;
      refresh = true;
      error = drafts.size ? "改动尚未同步，请检查网络后重试。" : "暂时无法读取账号的收藏和笔记。";
      if (e instanceof Error && e.name === "Error" && e.message) error = e.message;
      if (retries < 3) retryTimer = setTimeout(sync, 2000 * 2 ** retries++);
    } finally {
      busy = false;
      render();
    }
    if (active && !error && (refresh || batch().length)) schedule(250);
  }

  function schedule(delay) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(sync, delay);
  }

  function update(id, changes) {
    if ("opened" in changes) {
      history[id] = changes;
      if (!localWarning) {
        try { localStorage.setItem(historyKey, JSON.stringify(history)); }
        catch { localWarning = "最近打开记录仅保留在当前页面。"; }
      }
    } else {
      const draft = { ...drafts.get(id), ...changes };
      if ("saved" in changes) delete draft.importSaved;
      if ("note" in changes) draft.revision ??= cloud.get(id)?.revision ?? 0;
      store(id, draft);
      schedule("note" in changes ? 650 : 0);
    }
    render();
  }

  function resolve(id, keepDraft) {
    const draft = { ...drafts.get(id) };
    if (keepDraft) draft.revision = cloud.get(id)?.revision ?? 0;
    else {
      delete draft.note;
      delete draft.revision;
    }
    store(id, draft);
    render();
    sync();
  }

  function reload() {
    refresh = true;
    sync();
  }
  function visible() {
    if (document.visibilityState === "hidden") sync();
    else reload();
  }
  function storage(event) {
    if (event.key?.startsWith(prefix) && event.newValue === null) reload();
    if (event.key === historyKey) {
      try { history = readRecords(event.newValue); }
      catch { localWarning = "最近打开记录暂时无法读取。"; }
      render();
    }
  }

  loadDevice();
  render();
  sync();
  window.addEventListener("online", reload);
  window.addEventListener("focus", reload);
  window.addEventListener("pagehide", sync);
  window.addEventListener("storage", storage);
  document.addEventListener("visibilitychange", visible);
  return {
    update, resolve, flush: sync, reload,
    close() {
      active = false;
      clearTimeout(saveTimer);
      clearTimeout(retryTimer);
      window.removeEventListener("online", reload);
      window.removeEventListener("focus", reload);
      window.removeEventListener("pagehide", sync);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visible);
    },
  };
}

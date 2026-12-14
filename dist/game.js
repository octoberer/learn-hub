import { missions, regions } from "./campaign.js";
import { drawMap } from "./chart.js";

const app = document.querySelector("#app");
const legacyKey = "systems-archipelago.v1";
const storageKey = legacyKey + ".feishu." + app.dataset.account;
const status = document.querySelector("#status");
const xpLabel = document.querySelector("#xp");
const dateFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });

const state = readState();
let selectedRegion = firstCurrent()?.region ?? regions.at(-1).id;
let simulator = freshSimulator();

function readState(key = storageKey) {
  const empty = { goal: "", notes: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(key)) ?? empty;
    const notes = {};
    for (const mission of missions) {
      const note = stored.notes?.[mission.id];
      if (!note || typeof note !== "object") continue;
      const checks = mission.steps.map((_, index) => note.checks?.[index] === true);
      const evidence = typeof note.evidence === "string" ? note.evidence.slice(0, 6000) : "";
      const completed = typeof note.doneAt === "string" && Number.isFinite(Date.parse(note.doneAt));
      const doneAt = completed && checks.every(Boolean) && evidence.trim() ? note.doneAt : null;
      notes[mission.id] = { checks, evidence, doneAt };
    }
    const goal = typeof stored.goal === "string" ? stored.goal.slice(0, 120) : "";
    return { goal, notes };
  } catch {
    return empty;
  }
}

function writeState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    status.textContent = "浏览器存储不可用，本次记录可能在刷新后丢失。";
    return false;
  }
}

function editableNote(mission) {
  state.notes[mission.id] ??= {
    checks: mission.steps.map(() => false),
    evidence: "",
    doneAt: null,
  };
  return state.notes[mission.id];
}

function hasProgress(progress) {
  return Boolean(progress.goal || Object.values(progress.notes).some((note) =>
    note.evidence.trim() || note.checks.some(Boolean)));
}

function regionMissions(region) {
  return missions.filter((mission) => mission.region === region.id);
}

function missionStatus(mission) {
  if (state.notes[mission.id]?.doneAt) return "done";
  const index = missions.indexOf(mission);
  return index === 0 || state.notes[missions[index - 1].id]?.doneAt ? "current" : "locked";
}

function firstCurrent() {
  return missions.find((mission) => missionStatus(mission) === "current");
}

function escaped(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function completedMissions(all = missions) {
  return all.filter((mission) => missionStatus(mission) === "done");
}

function meter(done, total) {
  const percent = Math.round(100 * done / total);
  return `<div class="meter" role="progressbar" aria-label="通关进度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}">
    <span style="width:${percent}%"></span></div>`;
}

function intro(title, subtitle, extra = "") {
  return `<div class="intro"><div><h1 id="page-title" tabindex="-1">${title}</h1>
    <p class="muted">${subtitle}</p></div>${extra}</div>`;
}

function questStatusText(mission) {
  return { done: "已通关", current: "可挑战", locked: "待解锁" }[missionStatus(mission)];
}

function questLink(mission) {
  return `<a class="quest-link" href="#quest/${mission.id}">
    <strong>${mission.title}</strong><span class="quest-status ${missionStatus(mission)}">${questStatusText(mission)}</span></a>`;
}

function regionState(region) {
  const levels = regionMissions(region);
  if (completedMissions(levels).length === levels.length) return "done";
  return levels.some((mission) => missionStatus(mission) === "current") ? "current" : "locked";
}

function renderMap() {
  const done = completedMissions().length;
  const region = regions.find((candidate) => candidate.id === selectedRegion);
  const levels = regionMissions(region);
  const completed = completedMissions(levels).length;
  const current = levels.find((mission) => missionStatus(mission) === "current");
  const previous = missions[missions.indexOf(levels[0]) - 1];
  const statusText = current ? "开始关卡" : completed === levels.length ? "查看通关凭证" : "查看解锁条件";
  const action = current ?? (completed === levels.length ? levels.at(-1) : levels[0]);
  const campaignMeter = `<div class="intro-progress"><div class="meter-title"><span class="muted">全图进度</span>
    <strong>${done} / ${missions.length} 关</strong></div>${meter(done, missions.length)}</div>`;
  const subtitle = state.goal
    ? `本次探索目标 · ${escaped(state.goal)}`
    : "在五个技术区域完成实际实验，用通关凭证记录你的工程判断。";

  app.innerHTML = intro("世界地图", subtitle, campaignMeter) + `
    <div class="board">
      <section class="map" aria-label="系统群岛互动地图">
        <canvas id="ocean-chart" aria-hidden="true"></canvas>
        <div class="map-compass" aria-hidden="true">N<b></b></div>
        ${regions.map((island) => `<button type="button" class="map-marker ${regionState(island)}"
          style="--x:${island.position[0]}%;--y:${island.position[1]}%;--region:${island.color}"
          aria-label="${island.name}" aria-pressed="${island.id === selectedRegion}" data-region="${island.id}">
          <span class="marker-dot" aria-hidden="true">${regionState(island) === "done" ? "✓" : island.sigil}</span>
          <span class="marker-label" aria-hidden="true">${island.name}</span></button>`).join("")}
        <div class="map-caption"><i aria-hidden="true"></i><span>主线航路</span></div>
      </section>
      <aside class="panel inspector" aria-label="当前区域" style="--region:${region.color}">
        <h2 class="region-heading"><span class="region-icon" aria-hidden="true">${region.sigil}</span>${region.name}</h2>
        <p class="region-lead muted">${region.goal}</p>
        <div class="region-meter"><div class="meter-title"><span class="muted">区域进度</span>
          <strong>${completed} / ${levels.length} 关</strong></div>${meter(completed, levels.length)}</div>
        <div class="region-quests">${levels.map(questLink).join("")}</div>
        ${regionState(region) === "locked" ? `<p class="region-lead muted small">完成「${previous.title}」可解锁。</p>` : ""}
        <div class="action-stack"><a class="button ${current ? "primary" : ""} block" href="#quest/${action.id}">${statusText}</a></div>
      </aside>
    </div>
    <section class="world-index" aria-label="区域列表">
      <div class="world-grid">${regions.map((island) => {
        const islandMissions = regionMissions(island);
        const islandDone = completedMissions(islandMissions).length;
        return `<button type="button" class="world-tile" style="--region:${island.color}" data-region="${island.id}"
          aria-pressed="${island.id === selectedRegion}">
          <strong><span aria-hidden="true">${island.sigil}</span>${island.name}</strong>
          <small>${islandDone} / ${islandMissions.length} 关${regionState(island) === "locked" ? " · 待解锁" : ""}</small>
        </button>`;
      }).join("")}</div>
    </section>`;
  drawMap(document.querySelector("#ocean-chart"));
}

function renderQuestIndex() {
  app.innerHTML = intro("关卡手册", "可以预览每一关。提交当前关的实验凭证后，下一关会解锁。") +
    `<div class="whole-list">${regions.map((region) => `<section class="panel list-panel" style="--region:${region.color}">
      <h2 class="region-heading"><span class="region-icon" aria-hidden="true">${region.sigil}</span>${region.name}</h2>
      <p class="muted">${region.goal}</p>
      <div class="region-quests">${regionMissions(region).map(questLink).join("")}</div>
    </section>`).join("")}</div>`;
}

function renderQuest(mission) {
  const region = regions.find((item) => item.id === mission.region);
  const levelStatus = missionStatus(mission);
  const active = levelStatus === "current";
  const done = levelStatus === "done";
  const note = editableNote(mission);
  const index = missions.indexOf(mission);
  const previous = missions[index - 1];
  const next = missions[index + 1];
  app.innerHTML = `
    <div class="intro"><div><h1 id="page-title" tabindex="-1">${mission.title}</h1>
      <div class="heading-meta muted small"><a href="#quests">关卡手册</a>
        <span>${region.name}</span><span>${mission.duration}</span>
        <span class="quest-status ${levelStatus}">${questStatusText(mission)}</span>
        <span>＋${mission.xp} XP</span>
      </div></div></div>
    <div class="quest-layout">
      <div class="quest-main">
        <section class="panel">
          <h2>关卡目标</h2>
          <p class="mission-goal">${mission.goal}</p>
          <div class="step-list" aria-label="实施步骤">${mission.steps.map((step, position) => `
            <label class="step"><input type="checkbox" data-step="${position}" ${note.checks[position] ? "checked" : ""}
              ${active ? "" : "disabled"}><span>${step}</span></label>`).join("")}
          </div>
        </section>
        ${mission.simulator ? '<section class="panel" id="simulator" aria-label="数据演练台"></section>' : ""}
      </div>
      <aside class="panel mission-proof">
        <h2>通关凭证</h2>
        <p>${mission.proof}</p>
        <details class="muted small"><summary>查看凭证示例</summary><p>${mission.sample}</p></details>
        ${levelStatus === "locked" ? `
          <div class="gate-panel"><p class="muted">完成「${previous.title}」后，可以提交本关凭证。</p>
          <a href="#quest/${previous.id}" class="button block">查看前置关卡</a></div>` : `
          <form id="proof-form">
            <label for="proof">${done ? "已记录的凭证" : "实验记录"}</label>
            <textarea id="proof" name="proof" maxlength="6000" ${done ? "readonly" : ""}
              placeholder="记录你做了什么、看到了什么，或贴上结果链接。">${escaped(note.evidence)}</textarea>
            ${active ? '<button type="submit" class="button primary block" id="complete">提交凭证并通关</button><small id="proof-hint" class="muted"></small>' : ""}
            ${done ? `<p class="good">已通关 · ＋${mission.xp} XP</p>
              <a href="${next ? "#quest/" + next.id : "#log"}" class="button primary block">${next ? "前往下一关" : "查看航行日志"}</a>` : ""}
          </form>`}
      </aside>
    </div>`;
  if (mission.simulator) renderSimulator();
  if (active) refreshProof(mission);
}

function refreshProof(mission) {
  const note = editableNote(mission);
  const remaining = note.checks.filter((value) => !value).length;
  const hasEvidence = Boolean(note.evidence.trim());
  const message = remaining ? `还有 ${remaining} 个步骤待完成。` : "已勾选所有实施步骤。";
  document.querySelector("#complete").disabled = remaining > 0 || !hasEvidence;
  document.querySelector("#proof-hint").textContent = hasEvidence ? message : message + " 请填写实验记录。";
}

function renderLog() {
  const done = completedMissions();
  const entries = done.map((mission) => `
    <article class="panel journal-entry">
      <h2>${mission.title}</h2>
      <div class="good small">${dateFormat.format(new Date(state.notes[mission.id].doneAt))} · ＋${mission.xp} XP</div>
      <p>${escaped(state.notes[mission.id].evidence)}</p>
      <a href="#quest/${mission.id}">查看关卡与步骤</a>
    </article>`).join("");
  app.innerHTML = intro("航行日志", "在这里保存自己的探索目标和已通关的实验记录。") + `
    <div class="whole-list">
      ${!hasProgress(state) && hasProgress(readState(legacyKey)) ? `<section class="panel">
        <h2>旧本地存档</h2>
        <p class="muted region-lead">这个浏览器里有之前未绑定账号的游玩记录。</p>
        <button class="button action-stack" type="button" id="import-local">导入到当前飞书账号</button>
      </section>` : ""}
      <section class="panel mission-proof">
        <h2>我的探索目标</h2>
        <form id="goal-form">
          <label for="goal">这轮想独立做成什么？</label>
          <textarea id="goal" name="goal" rows="2" maxlength="120"
            placeholder="如：独立画出一个 App 功能的数据链路，并验证超时后的行为。">${escaped(state.goal)}</textarea>
          <button class="button primary" type="submit">保存目标</button>
          <span id="goal-message" class="good small" role="status"></span>
        </form>
      </section>
      ${done.length ? `<div><button class="button" type="button" id="export">导出通关记录</button></div>
        <div class="journal-grid">${entries}</div>` : `<section class="panel journal-empty">
        <h2>通关记录</h2><p class="muted">完成首关后，实验凭证会出现在这里。</p>
        <a class="button" href="#quest/trace">前往首关</a></section>`}
    </div>`;
}

function freshSimulator() {
  return { online: true, screen: 3, disk: 3, server: 3, events: ["已加载样例。三个位置各有 3 条记录。"] };
}

function renderSimulator(focusedAction) {
  const element = document.querySelector("#simulator");
  element.innerHTML = `
    <div class="sim-head">
      <h2>数据演练台</h2><span class="sim-state ${simulator.online ? "" : "offline"}">${simulator.online ? "网络已连接" : "离线"}</span>
    </div>
    <div class="sim-metrics">
      <div><span class="muted small">页面显示</span><strong>${simulator.screen}</strong></div>
      <div><span class="muted small">本地存储</span><strong>${simulator.disk}</strong></div>
      <div><span class="muted small">服务端</span><strong>${simulator.server}</strong></div>
    </div>
    <div class="sim-actions">
      <button type="button" class="button" data-sim="network">${simulator.online ? "切换为离线" : "恢复网络"}</button>
      <button type="button" class="button" data-sim="increase">累计 1 条</button>
      <button type="button" class="button" data-sim="restart">模拟 App 重启</button>
      <button type="button" class="button" data-sim="reset">重置演练</button>
    </div>
    <ol class="sim-events" aria-live="polite">${simulator.events.map((event) => `<li>${event}</li>`).join("")}</ol>`;
  if (focusedAction) element.querySelector(`[data-sim="${focusedAction}"]`).focus({ preventScroll: true });
}

function runSimulator(action) {
  let description;
  switch (action) {
    case "network":
      simulator.online = !simulator.online;
      if (simulator.online) {
        simulator.server = simulator.disk;
        description = "恢复网络，服务端确认的记录已更新为 " + simulator.server + " 条。";
      } else {
        description = "网络已断开，服务端暂时保留之前确认的值。";
      }
      break;
    case "increase":
      simulator.disk += 1;
      simulator.screen = simulator.disk;
      if (simulator.online) simulator.server = simulator.disk;
      description = simulator.online ? "新增记录已写入本地并同步到服务端。" : "新增记录只写入本地，等待恢复网络。";
      break;
    case "restart":
      simulator.screen = simulator.disk;
      description = "页面从设备存储恢复，共显示 " + simulator.screen + " 条记录。";
      break;
    case "reset":
      simulator = freshSimulator();
      break;
  }
  if (description) simulator.events = [description, ...simulator.events].slice(0, 4);
  renderSimulator(action);
}

function findQuestFromHash() {
  const [page, id] = location.hash.slice(1).split("/");
  return page === "quest" ? missions.find((mission) => mission.id === id) : undefined;
}

function renderCurrentPage({ focus = false, scroll = false } = {}) {
  const mission = findQuestFromHash();
  const hash = location.hash.slice(1);
  let tab = "map";
  if (mission || hash === "quests") tab = "quests";
  if (hash === "log") tab = "log";

  for (const link of document.querySelectorAll("[data-tab]")) {
    if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  xpLabel.textContent = completedMissions().reduce((sum, item) => sum + item.xp, 0);
  if (mission) renderQuest(mission);
  else if (tab === "quests") renderQuestIndex();
  else if (tab === "log") renderLog();
  else renderMap();

  const heading = document.querySelector("#page-title");
  document.title = `${heading.textContent} · 系统群岛`;
  if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
  if (focus) heading.focus({ preventScroll: true });
}

function exportLog() {
  const lines = ["# 系统群岛 · 航行日志", ""];
  if (state.goal) lines.push("本次探索目标 · " + state.goal, "");
  for (const mission of completedMissions()) {
    const note = state.notes[mission.id];
    lines.push("## " + mission.title, "", dateFormat.format(new Date(note.doneAt)), "", note.evidence, "");
  }
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "系统群岛-航行日志.md";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.region) {
    const sourceClass = button.classList.contains("map-marker") ? "map-marker" : "world-tile";
    selectedRegion = button.dataset.region;
    renderMap();
    document.querySelector(`.${sourceClass}[data-region="${selectedRegion}"]`).focus({ preventScroll: true });
    const name = regions.find((region) => region.id === selectedRegion).name;
    status.textContent = "已选择" + name;
  }
  if (button.dataset.sim) runSimulator(button.dataset.sim);
  if (button.id === "export") exportLog();
  if (button.id === "import-local" && !hasProgress(state)) {
    const legacy = readState(legacyKey);
    if (!hasProgress(legacy)) return;
    Object.assign(state, legacy);
    selectedRegion = firstCurrent()?.region ?? regions.at(-1).id;
    const saved = writeState();
    renderCurrentPage({ focus: true });
    if (saved) status.textContent = "旧本地存档已导入当前账号。";
  }
});

app.addEventListener("change", (event) => {
  const mission = findQuestFromHash();
  if (!mission || missionStatus(mission) !== "current" || event.target.dataset.step === undefined) return;
  editableNote(mission).checks[Number(event.target.dataset.step)] = event.target.checked;
  writeState();
  refreshProof(mission);
});

app.addEventListener("input", (event) => {
  if (event.target.id === "goal") document.querySelector("#goal-message").textContent = "";
  const mission = findQuestFromHash();
  if (!mission || missionStatus(mission) !== "current" || event.target.id !== "proof") return;
  editableNote(mission).evidence = event.target.value.slice(0, 6000);
  writeState();
  refreshProof(mission);
});

app.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "goal-form") {
    state.goal = document.querySelector("#goal").value.trim().slice(0, 120);
    document.querySelector("#goal-message").textContent = writeState() ? "已保存" : "本次会话已记录";
    return;
  }
  const mission = findQuestFromHash();
  if (event.target.id !== "proof-form" || !mission || missionStatus(mission) !== "current") return;
  const note = editableNote(mission);
  if (!note.checks.every(Boolean) || !note.evidence.trim()) return;
  note.evidence = note.evidence.trim();
  note.doneAt = new Date().toISOString();
  selectedRegion = firstCurrent()?.region ?? mission.region;
  const saved = writeState();
  renderCurrentPage({ focus: true });
  if (saved) status.textContent = "已通关，获得 " + mission.xp + " XP。";
});

window.addEventListener("hashchange", () => renderCurrentPage({ focus: true, scroll: true }));
renderCurrentPage();

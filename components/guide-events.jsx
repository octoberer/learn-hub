"use client";

import { useState } from "react";
import { chargingSteps, feedbackSteps } from "../lib/guide-events.js";
import { Robot, Tree } from "./mower-field.jsx";
import { studySourceIds } from "../lib/study-text.js";
import { StudyText } from "./study-text.jsx";
import { Icon } from "./icons.jsx";
import "./guide-events.css";

const scenarios = {
  charging: [["normal", "正常充电"], ["missing", "对接后无反馈"]],
  feedback: [["current", "正常上报"], ["waiting", "缺少开工反馈"], ["stale", "旧进度晚到"], ["other", "上一轮任务"]],
};

function Station({ step, frame }) {
  const [x, y] = frame.owner === 2 ? [92, 53] : [[69, 78], [149, 103], [251, 103]][step] || [334, 103];
  const waiting = step === 0 ? [77, 202] : frame.owner === 2 ? [248, 103] : [188, 202];
  return <>
    <svg viewBox="0 0 464 262" className="station-view" aria-hidden="true">
      <defs>
        <pattern id="grass" width="45" height="45" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
          <rect width="45" height="45" fill="#e5f5e3" />
          <rect width="22" height="45" fill="#d9efd9" />
        </pattern>
      </defs>
      <path d="M37 57Q44 22 91 18H361Q439 22 440 92V175Q435 238 376 240H65Q12 232 19 179Z"
        stroke="#8bbf9b" strokeWidth="1.6" fill="url(#grass)" />
      <g fill="none" strokeWidth="28" stroke="#fff" strokeLinecap="round">
        <path d="M72 103H367M74 202H188Q252 202 252 135V103" />
      </g>
      <path d="M72 103H357M74 202H188Q252 202 252 135V103" strokeDasharray="6 5" fill="none" stroke="#8aabb3" strokeWidth="2.3"/>
      <rect x="146" y="166" width="84" height="70" rx="13" fill="#eaf5ff" stroke="#3273b4" strokeDasharray="5 4" strokeWidth="1.6" />
      <rect x="295" y="64" width="111" height="78" rx="12" fill={frame.charging ? "#bbefc7" : "#ffffff"} stroke="#577f73" strokeWidth="2"/>
      <rect x="369" y="72" width="31" height="62" rx="6" stroke="#2b4758" strokeWidth="2" fill={frame.charging ? "#1c814b" : "#405666"} />
      <path d="M388 85L375 106H384L381 121L395 99H386Z" fill="#fff"/>
      <g fontSize="15" fontWeight="600" fill="#214f41" textAnchor="middle">
        <text x="351" y="51">R 充电位</text>
        <text x="188" y="155">等待区</text>
      </g>
      <Tree x={175} y={34} scale={.87}/><Tree x={201} y={29} scale={.56}/>
      <Tree x={379} y={207} scale={1.1}/><Tree x={407} y={185} scale={.78}/>
      <Robot x={x} y={y} angle={frame.owner === 2 ? 180 : 0} scale={.78}/>
      <Robot x={waiting[0]} y={waiting[1]} angle={0} scale={.78} paint="#81bfff"/>
    </svg>
    <div className="vehicle-pair">
      <span>1 号车 <b>{frame.first}</b></span>
      <span>2 号车 <b>{frame.second}</b></span>
    </div>
  </>;
}

function Receipt({ frame }) {
  const packet = frame.message || frame;
  return <div className="receipt-view">
    <div className="receipt-line">
      <span>{frame.sender}</span>
      <span>任务 {packet.task}{!frame.waiting && packet.version && " / 第 " + packet.version + " 版"}</span>
    </div>
    <strong>{frame.waiting ? frame.event : packet.state}{packet.percent != null && " " + packet.percent + "%"}</strong>
    <div className="receipt-flow" data-warning={!!frame.warning}>
      <Icon name="down" /> {frame.waiting ? "保留上次确认的状态" : frame.warning ? "忽略这条消息" : "更新界面"}
    </div>
    <div className="app-display">
      <div className="receipt-line"><b>2 号车</b><span>App　/　任务 {frame.task}</span></div>
      <div className="receipt-status">{frame.state} {frame.percent != null && <b>{frame.percent}%</b>}</div>
      <div className="receipt-progress"><span style={{width: (frame.percent ?? 0) + "%"}} /></div>
      <small>{frame.version ? "上次确认 " + (frame.confirmedAt ?? frame.time) + " · 第 " + frame.version + " 版" : "等待车辆确认"}</small>
      {frame.waiting && <div>等待开工反馈</div>}
    </div>
  </div>;
}

export function GuideEvents({ id, sources, selected, mode: requestedMode, step: requestedStep }) {
  const charging = id === "charging";
  const choices = scenarios[id];
  const [mode, setMode] = useState(choices.find(([value]) => value === requestedMode)?.[0] ?? choices[0][0]);
  const steps = charging ? chargingSteps(mode === "missing") : feedbackSteps(mode);
  const [step, setStep] = useState(() => {
    const matches = s => studySourceIds(s.why).includes(selected);
    const target = steps.findIndex((s, i) => matches(s) && String(i) === requestedStep);
    if (target >= 0) return target;
    const first = steps.findIndex(matches);
    return first >= 0 ? first : charging ? 3 : 2;
  });
  const frame = steps[step];
  return (
    <section className="event-lab" aria-label={charging ? "共享充电位演示" : "任务反馈演示"}>
      <div className="event-controls">
        <strong>教学示例</strong>
        <div role="group" aria-label="切换场景">
          {choices.map(([value, label]) => <button key={value} type="button" aria-pressed={value === mode}
            onClick={() => { setMode(value); setStep(value === "waiting" ? 2 : 4); }}>{label}</button>)}
        </div>
      </div>
      <div className="event-columns">
        <div className="event-view">
          {charging ? <Station frame={frame} step={step}/> : <Receipt frame={frame}/>}
        </div>
        <div className="event-log">
          <div className="event-caption">{charging ? "充电位记录" : "任务时间线"}<span>选择一条记录查看变化</span></div>
          {steps.map((s, i) => <button type="button" key={i} aria-pressed={step === i} onClick={() => setStep(i)}>
            <time>{s.time}</time><span>{s.event}</span>
          </button>)}
        </div>
      </div>
      <div className="event-result">
        <div role="status" aria-live="polite">
          <strong data-warning={!!frame.warning}>{charging ? "R 站当前分给 " + frame.owner + " 号车" :
            "App 显示「" + frame.state + "」" + (frame.percent ? " " + frame.percent + "%" : "")}</strong>
          <p><StudyText text={frame.why} sources={sources} guide={id} state={{ scenario: mode, step }} /></p>
        </div>
      </div>
    </section>
  );
}

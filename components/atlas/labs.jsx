"use client";

import { useState } from "react";
import s from "./atlas.module.css";

const times = { A: 10, B: 10, C: 20, D: 20 };
const plans = [
  { title: "各割一侧", paths: [["A", "B"], ["C", "D"]] },
  { title: "交叉分工", paths: [["A", "转场", "C"], ["D", "转场", "B"]] },
];

function schedule({ title, paths }, transfer) {
  const vehicles = paths.map((path, i) => {
    const segments = path.map((key) => ({ key, minutes: times[key] ?? transfer }));
    return { name: i === 0 ? "甲车" : "乙车", segments, duration: segments.reduce((sum, part) => sum + part.minutes, 0) };
  });
  const durations = vehicles.map((vehicle) => vehicle.duration);
  return { title, vehicles, finish: Math.max(...durations), total: durations.reduce((sum, t) => sum + t, 0) };
}

function Timeline({ plan, scale }) {
  return <section className={s.plan}>
    <header><h3>{plan.title}</h3><span>全场 <strong>{plan.finish} 分</strong> · 两车合计 {plan.total} 分</span></header>
    {plan.vehicles.map((vehicle) => <div className={s.lane} key={vehicle.name}>
      <span>{vehicle.name}</span>
      <div className={s.bars}>{vehicle.segments.map(({ key, minutes }) =>
        minutes > 0 && <div key={key} data-region={key === "转场" ? "transfer" : ["A","B"].includes(key) ? "east" : "west"}
          style={{width: minutes / scale * 100 + "%"}} title={key + " " + minutes + " 分钟"}>
          {key === "转场" && minutes < 7 ? <span className="sr-only">转场 {minutes} 分钟</span> : <>{key} {minutes}</>}
        </div>)}</div>
      <strong>{vehicle.duration} 分</strong>
    </div>)}
  </section>;
}

export function Dispatch() {
  const [transfer, setTransfer] = useState(12);
  const [local, cross] = plans.map((plan) => schedule(plan, transfer));
  const delta = cross.finish - local.finish;
  const scale = 50;
  return <div className={s.lab}>
    <p>甲从东区出发，A、B 两块地各割 10 分钟。乙从西区出发，C、D 各割 20 分钟。两车同时开工，跨区时各转场一次。</p>
    <div className={s.control}>
      <label htmlFor="transfer">单程转场 <strong>{transfer} 分钟</strong></label>
      <input id="transfer" type="range" min="0" max="20" step="1" value={transfer}
        aria-valuetext={transfer + " 分钟"} onChange={(event) => setTransfer(Number(event.target.value))} />
      <div className={s.presets}>{[6, 10, 12].map((t) => <button key={t} type="button"
        onClick={() => setTransfer(t)} aria-pressed={transfer === t}>{t} 分</button>)}</div>
    </div>
    <div className={s.axis} aria-hidden="true">{[0,10,20,30,40,50].map((t) => <span key={t}>{t}</span>)}</div>
    <Timeline plan={local} scale={scale} />
    <Timeline plan={cross} scale={scale} />
    <div className={s.verdict} aria-live="polite">
      <h2>{delta === 0 ? "两种方案同时完工" : (delta > 0 ? "各割一侧" : "交叉分工") + "早 " + Math.abs(delta) + " 分钟完工"}</h2>
      <p>各割一侧要等乙车割完，共 {local.finish} 分钟。交叉分工每台车用时 30 + {transfer} = {cross.finish} 分钟，
        {cross.total === local.total ? "两车总用时相同。" : "两车合计多用 " + (cross.total - local.total) + " 分钟。"}</p>
      <p>转场 10 分钟是分界点。试试 6 分钟，如果球场要尽早开场，和希望减少两车总用时，选择会一样吗？</p>
    </div>
    <p className={s.note}>教学算例仅比较这两种分工，忽略区内转场、充电、排队和返程。条形长度表示用时，绿色为东区，蓝色为西区，橙色为转场。</p>
  </div>;
}

const events = [
  { title: "发起作业", facts: ["发出请求", "受理作业", "接收任务"],
    verdict: "已受理，等待执行反馈", detail: "在这个例子里，机器已经收到任务。平台只确认了受理，手机此时还没有看到开始作业的证据。" },
  { title: "开始执行", facts: ["显示进行中", "收到反馈", "开始割草"],
    verdict: "最近一次确认，机器正在作业", detail: "机器报告了本次执行的开始时间和进度。手机可以显示这次反馈，并说明数据更新于何时。" },
  { title: "连接中断", facts: ["上报已过期", "未收到结果", "完工并暂存"],
    verdict: "最后一次确认正在作业，当前状态未知", detail: "假设机器断联后继续作业，已在本地记录完工。平台和手机仍然看不到这条记录。此时可以展示最后确认的进度、时间和失联提示。" },
  { title: "补传结果", facts: ["显示已完成", "核对并入库", "补传记录"],
    verdict: "已收到并核对本次执行的完工记录", detail: "平台用执行标识关联补传记录，重复上报只计一次。手机可以显示该次执行完成，现场的割草质量还需其他证据。" },
];
const sides = ["手机", "平台", "机器"];

export function Offline() {
  const [step, setStep] = useState(2);
  const current = events[step];
  return <div className={s.lab}>
    <p>假设机器在断联期间完成了任务。站在手机用户的角度，在哪一步才有足够的依据显示“已完成”？</p>
    <div className={s.steps} role="group" aria-label="选择作业时刻">
      {events.map((event, index) => <button key={event.title} type="button" aria-pressed={step === index}
        onClick={() => setStep(index)}><span>0{index + 1}</span>{event.title}</button>)}
    </div>
    <div aria-live="polite">
      <div className={s.facts}>{sides.map((side, i) => <div key={side}>
        <span>{side}</span><strong>{current.facts[i]}</strong>
      </div>)}</div>
      <div className={s.verdict}><h2>{current.verdict}</h2><p>{current.detail}</p></div>
    </div>
    <p className={s.note}>这是一个假设情境。四个时刻仅表示事件顺序，具体断联行为取决于实际产品设计。</p>
  </div>;
}

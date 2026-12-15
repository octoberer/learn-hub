"use client";

import { useState } from "react";
import { coverage, evaluatePlans, groundArea, messages, replay } from "../../lib/fleet-model.js";
import s from "./fleet.module.css";

function Choices({ labels, active, change, title }) {
  return <div className={s.choices} role="group" aria-label={title}>
    {labels.map((label, index) => <button type="button" key={label}
      onClick={() => change(index)} aria-pressed={index === active}>{label}</button>)}
  </div>;
}

function Metrics({ items }) {
  return <dl className={s.metrics} aria-live="polite">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function Ground() {
  const [width, setWidth] = useState(10);
  const { net, excluded } = groundArea(width);
  return <div className={s.practice}>
    <label className={s.slider}>东侧水域宽度 <strong>{width} 米</strong>
      <input type="range" min="0" max="20" step="1" value={width} aria-valuetext={width + " 米"}
        onChange={e=>setWidth(Number(e.target.value))}/></label>
    <svg className={s.plot} viewBox="0 0 414 228" role="img" aria-label={`地块宽 40 米、高 20 米，去除东侧水域后可割宽度为 ${40-width} 米`}>
      <defs><pattern id="shore" width="18" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 6Q4 1 9 6T18 6" fill="none" stroke="#9bd2e6" opacity=".52"/></pattern>
        <pattern id="lawn" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(27)">
          <rect width="9" height="18" fill="#a9e3a2" opacity=".1"/></pattern></defs>
      <g transform="translate(42 32)">
        <rect width="340" height="170" fill="#266247"/><rect width="340" height="170" fill="url(#lawn)"/>
        <rect x={340-width*8.5} width={width*8.5} height="170" fill="#245672"/>
        <rect x={340-width*8.5} width={width*8.5} height="170" fill="url(#shore)"/>
        <rect width="340" height="170" fill="none" stroke="#b0dcc5" strokeWidth="1.5"/>
        <path d={`M${340-width*8.5} 0v170`} stroke="#f9dcab" strokeDasharray="5 4" strokeWidth="2"/>
        <g fill="#edf8ef" textAnchor="middle" fontSize="13">
          <text x="170" y="-12">40 米</text><text transform="translate(-15 85) rotate(-90)">20 米</text>
          <text x={(340-width*8.5)/2} y="76">A 区 · 可割</text>
          <text x={(340-width*8.5)/2} y="103" fontSize="21" fontWeight="700">{net} m²</text>
          {width >= 7 && <text x={340-width*4.25} y="91" stroke="#245672" strokeWidth="4" paintOrder="stroke">水域</text>}
          <text x={(340-width*8.5)/2} y="190">{40-width} 米</text>
        </g>
      </g>
    </svg>
    <Metrics items={[["外圈面积","800 m²"],["扣除水域",excluded+" m²"],["可割面积", net+" m²"]]}/>
  </div>;
}

export function Coverage() {
  const [axis, setAxis] = useState(0);
  const { run, count, distance, turns, seconds } = coverage(axis === 0);
  const path = Array.from({length:count}, (_, i) => {
    const start = i===0 ? "M0 10" : "v20";
    return start + "h" + (i % 2 === 0 ? 1 : -1) * (run*10);
  }).join("");
  return <div className={s.practice}>
    <Choices labels={["沿长边走","沿短边走"]} active={axis} change={setAxis} title="往返方向"/>
    <svg className={s.plot} viewBox="0 0 350 232" role="img" aria-label={count+" 趟折返路线"}>
      <g transform="translate(25 16)">
        <rect width="300" height="200" fill="#204c3c" stroke="#83bf9b" rx="4"/>
        <g transform={axis === 0 ? undefined : "translate(300 0) rotate(90)"}>
          {Array.from({length:count}, (_, i) => <rect key={i} x="0" y={i*20} width={run*10} height="20" fill={i%2?"#367354":"#407f5e"}/>)}
          <path d={path} stroke="#d4f099" strokeWidth="2" strokeLinejoin="round" fill="none"/>
          <circle cy="10" r="6" fill="#f3c68c" stroke="#253c35" strokeWidth="2"/>
          <circle cx={count%2?run*10:0} cy={count*20-10} r="6" fill="#a0def3" stroke="#253c35" strokeWidth="2"/>
        </g>
      </g>
    </svg>
    <Metrics items={[["直行",count+" 趟 × "+run+" 米"],["掉头",turns+" 次"],["预计用时",Math.floor(seconds/60)+" 分 "+seconds%60+" 秒"]]}/>
    <p>直行 {distance} 米，用时 {distance * 60 / 40} 秒。另加掉头 {turns * 10} 秒和准备 60 秒。</p>
  </div>;
}

const handovers = [
  ["P1 分给甲","R1 执行中","尚未分配","360 m²","甲报告已覆盖 360 平方米，目标 J1-A 还剩 240 平方米。"],
  ["P1 已结束，P2 分给乙","R1 已中断","已分配，尚未执行","360 m²","已收到甲退出的证据，乙接受分配前不能算作已开工。R1 的结局和地块目标分开保留。"],
  ["P1、P2 均已结束","R1 已中断","R2 已完成","600 m²","假设乙补齐了不重叠的 240 平方米。J1-A 覆盖达标，整场 J1 仍要核对其他地块。"],
];
export function Model() {
  const [index,setIndex] = useState(1);
  const [plan,a,b,area,why] = handovers[index];
  return <div className={s.practice}>
    <Choices title="换车过程" labels={["甲作业中","甲退出，改派乙","乙完工"]} active={index} change={setIndex}/>
    <div aria-live="polite">
      <div className={s.record}><span>作业 J1　/　地块目标 J1-A</span><strong>已覆盖 {area} ／ 600 m²</strong></div>
      <div className={s.record}><span>分配记录</span><strong>{plan}</strong></div>
      <div className={s.record}><span>甲车</span><strong>{a}</strong></div>
      <div className={s.record}><span>乙车</span><strong>{b}</strong></div>
      <p className={s.insight}>{why}</p>
    </div>
  </div>;
}

export function Events() {
  const [count,setCount] = useState(1);
  const { arrived, last, newest, kept } = replay(count);
  const progress = (sample) => sample ? Math.round(sample.area*100/600)+"%" : "待上报";
  return <div className={s.practice}>
    <div className={s.toolbar}>
      <strong>甲车 · R1</strong>
      <button type="button" onClick={()=>setCount(0)}>重置</button>
      <button type="button" disabled={count===messages.length} onClick={()=>setCount(count+1)}>投递下一条</button>
    </div>
    <table className={s.table}><caption>上报记录 · 已到达 {count} / {messages.length}</caption>
      <thead><tr><th>序号</th><th>采样</th><th>收到</th><th>覆盖</th></tr></thead>
      <tbody>{arrived.map(event => <tr key={event.received}><td>#{event.seq}</td><td>{event.captured}</td><td>{event.received}</td><td>{event.area} m²</td></tr>)}</tbody>
    </table>
    <Metrics items={[["按到达顺序",progress(last)],["按执行内序号",progress(newest)],["去重后历史", kept+" 条"]]}/>
    <p className={s.insight} aria-live="polite">{[
      "还没有观测数据。未知进度和 0% 的含义不同。",
      "两种显示相同。下一条消息采集得更早，你预计哪一种显示会退回到 20%？",
      "第 11 条比第 12 条晚到。可把它补进历史，但当前进度应保留第 12 条的 40%。",
      "第 12 条的副本再次到达。两个界面看起来又一样了，先前的回跳仍然发生过。历史里也只应保留两个不同的采样。"
    ][count]}</p>
  </div>;
}

export function Compare() {
  const [delay,setDelay] = useState(14);
  const results = evaluatePlans(delay);
  const [fixed,cross] = results;
  return <div className={s.practice}>
    <label className={s.slider}>第四天转场 <strong>{delay} 分钟</strong>
      <input type="range" min="6" max="24" step="1" value={delay} aria-valuetext={delay+" 分钟"} onChange={e=>setDelay(Number(e.target.value))}/></label>
    <table className={s.table}><caption>每日完工用时 · 分钟</caption>
      <thead><tr><th>分工</th>{[1,2,3,4].map(day=><th key={day}>第{day}天</th>)}</tr></thead>
      <tbody>{results.map(r=><tr key={r.title}><th>{r.title}</th>{r.days.map((n,i)=><td key={i} data-late={n>40}>{n}{n>40 && " 超时"}</td>)}</tr>)}</tbody>
    </table>
    <Metrics items={[["交叉平均",cross.mean+" 分"],["交叉最慢",cross.worst+" 分"],["交叉准时",cross.onTime+" / 4 天"]]}/>
    <p className={s.insight}>固定分区四天都准时。交叉分工{cross.mean<fixed.mean?"平均快 "+(fixed.mean-cross.mean)+" 分钟":cross.mean===fixed.mean?"平均用时相同":"平均慢 "+(cross.mean-fixed.mean)+" 分钟"}，{cross.onTime===4?"四天也都准时。":"第四天晚了 "+(cross.worst-40)+" 分钟。"} 试着区分第四天准时的临界点和平均用时持平的临界点。</p>
  </div>;
}

const evidence = [
  ["06:32","乙最后上报 D 已割 60%，随后失联","保留 D 最后确认的进度与时间。通信状态改为失联，实际执行结果未知。甲空闲只说明有候选车，不能据此认定接管条件已满足。"],
  ["06:38","补到 D 的完工记录，执行 R-D，完工时间 06:37","核对 R-D 的归属和覆盖范围。假设记录有效，D 已完成，服务端在 06:38 得知这一事实。仍缺 C 的证据。"],
  ["06:39","收到同一执行、同一事件的副本","按执行标识和事件标识识别副本。记录接收情况，业务进度只算一次。C 仍待确认。"],
  ["06:42","补到 C 的记录，实际完工时间为 06:19","假设时钟可信、四区覆盖证据有效，A、B 在 06:32 前已完成。最后结束的是 D，整场在 06:37 完工，平台到 06:42 才能确认。若另有开场前必须确认的要求，该要求未达成。"],
];
export function Design() {
  const [index,setIndex] = useState(0);
  const [time,title,answer] = evidence[index];
  return <div className={s.practice}>
    <Choices title="收到证据的时刻" labels={evidence.map(r=>r[0])} active={index} change={setIndex}/>
    <p aria-live="polite"><strong>{time}　{title}</strong></p>
    <details className={s.reveal} key={index}>
      <summary>查看这一步的参考判断</summary><p>{answer}</p>
    </details>
    <button type="button" onClick={()=>setIndex((index+1)%evidence.length)}>
      {index===evidence.length-1?"重新推演":"揭开下一条记录 →"}
    </button>
  </div>;
}

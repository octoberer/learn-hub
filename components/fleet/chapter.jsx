import Link from "next/link";
import { atlasPath, findEntry, sources } from "../../lib/atlas.js";
import { fleetStages, fleetPath, numberOf } from "../../lib/fleet.js";
import { Dispatch, Offline } from "../atlas/labs.jsx";
import { ChapterNav } from "./path.jsx";
import { Check, Notebook } from "./notebook.jsx";
import { Ground, Coverage, Model, Events, Compare, Design } from "./practice.jsx";
import s from "./fleet.module.css";

const experiments = {
  ground: Ground, coverage: Coverage, dispatch: Dispatch, model: Model,
  events: Events, recovery: Offline, compare: Compare, design: Design,
};

function DesignReference() {
  return <details className={s.reveal}>
    <summary>示例架构 · 用一条记录串起五个环节</summary>
    <ol>
      <li><strong>地图与作业。</strong>保存 J1 使用的地图版本，以及 A 至 D 的目标范围。边界后来改了，仍能解释此次执行用了哪张图。</li>
      <li><strong>调度。</strong>先筛可用车辆和时间窗口，再比较预计工时。把每次分配及其理由留在 J1 下。要改派时先查原执行是否已退出、余量是否明确。</li>
      <li><strong>设备与通信。</strong>乙上报地块 D、执行 R-D、事件编号、采样时间及覆盖结果。平台记录接收时间，按执行和事件去重，迟到的旧记录仍可追溯。</li>
      <li><strong>应用与汇总。</strong>每块地独立维护最后可信进度和连接状态。按地块合并已确认区域，四块都达标才汇总全场。完成时刻和确认时刻分别展示。</li>
      <li><strong>回看效果。</strong>复原每次分工、改派和等待的依据。分开统计准时完工、准时确认和人工介入，检验是否真正减少等待。</li>
    </ol>
    <p>这是按职责划分的一种方案。团队可以先在同一个应用里实现这些模块，再根据负载和独立演进需要考虑拆分。</p>
  </details>;
}

export function Chapter({ stage, lesson }) {
  const previous = fleetStages[fleetStages.indexOf(stage)-1];
  const Experiment = experiments[stage.id];
  return <div className={s.reader}>
    <ChapterNav id={stage.id}/>
    <article className={s.article} key={stage.id}>
      <header>
        <span className={s.label}>第 {numberOf(stage)} 章　/　{stage.title}　·　约 {stage.minutes} 分钟</span>
        <h1>{stage.question}</h1><p className={s.lead}>{lesson.scene}</p>
        <p className={s.prep}><strong>开始前　</strong>{lesson.prerequisite} {previous && <Link href={fleetPath(previous)}>回看上一章 →</Link>}</p>
      </header>
      <section className={s.steps}>
        {lesson.steps.map(([name,body],i) => <div key={name}>
          <span>0{i+1}</span><div><h2>{name}</h2><p>{body}</p></div></div>)}
      </section>
      <section className={s.demonstration}>
        <span className={s.label}>互动推演　/　教学假设</span>
        <h2>{lesson.experiment}</h2>
        <p>{lesson.observe}</p>
        <Experiment exhaustive={stage.id === "dispatch"} />
      </section>
      <section className={s.takeaway}><h2>回到球场</h2><p>{lesson.takeaway}</p></section>
      {stage.id === "design" && <DesignReference/>}
      <section className={s.readings}>
        <h2>沿着原文再走一步</h2>
        <p>任选一份深入阅读。下列资料核对于 2026 年 12 月，示例参数和业务约定仅用于学习。</p>
        {lesson.reading.map(([key, hint]) => <div key={key}>
          <a href={sources[key].url} target="_blank" rel="noopener noreferrer">{sources[key].title} ↗</a>
          <p>{hint}</p>
        </div>)}
        <Link href={atlasPath(stage.topic)}>知识全景 · {findEntry(stage.topic).title} →</Link>
      </section>
      <Check check={lesson.check}/>
      <Notebook id={stage.id} prompt={lesson.note}/>
    </article>
  </div>;
}

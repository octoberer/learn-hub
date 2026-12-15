import { sources } from "../../../lib/atlas.js";
import s from "../../../components/fleet/fleet.module.css";
import { currentSession } from "../../../lib/current-session.js";
import { Field } from "../../../components/fleet/field.jsx";
import { PathOverview } from "../../../components/fleet/path.jsx";

export const metadata = { title: "Fleet 多机调度" };

function Ref({ id, children }) {
  return <a href={sources[id].url} target="_blank" rel="noopener noreferrer">{children} ↗</a>;
}

export default async function FleetPage() {
  if (!(await currentSession()).account) return null;
  return <PathOverview illustration={<Field />}>
    <details className={s.reveal}>
      <summary>为什么按这个顺序学？查看资料依据和适用范围</summary>
      <h3>结论</h3>
      <p>建议先给一块地估价，再比较车队分工。接着用换车、断联检验原来的设计。最后把方案放进不同的开场条件，判断它是否合适。熟悉地图和路径规划的读者也可以从第三章开始。</p>
      <h3>依据 · 2026 年 12 月核对</h3>
      <p>地块怎样变成工时？<Ref id="swaths">Fields2Cover</Ref> 展示了作业带方向与评价目标的关系。路线怎样变成分工？<Ref id="ort">OR-Tools</Ref> 比较最长路线，<Ref id="rmf">Open-RMF</Ref> 展示车队如何报价。</p>
      <p>哪些消息可以证明任务完成？<Ref id="action">ROS 2 Actions</Ref> 区分反馈和最终结果。重复请求如何识别？<Ref id="idem">AWS Builders’ Library</Ref> 讨论请求标识与迟到的重试。</p>
      <h3>冲突与不确定</h3>
      <p>最早完工、总占用最少和按时开场可能导向不同选择。路线最短也未必用时最少。先确定球场关心的目标，再决定如何比较分工。</p>
      <h3>没查到的部分</h3>
      <p>公开资料不能确定你们车型的转场耗时、失联行为和现场接管条件。课程用假设值推演，实际判断需要对照对应版本的车端约定和场地记录。</p>
    </details>
  </PathOverview>;
}

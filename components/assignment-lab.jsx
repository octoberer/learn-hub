"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { AssignmentField } from "./assignment-field.jsx";
import { topics } from "../content/topics.js";
import { caseKey, clock, initial, limits, plans, readCase, step, transfer, zones } from "../lib/assignment.js";
import { Icon } from "./icons.jsx";
import { SourceRow } from "./rows.jsx";

const status = (n) => (n === 0 ? "准时" : n > 0 ? "提前 " + n + " 分钟" : "超时 " + -n + " 分钟");
const num = (i) => "0" + (i + 1);
const areaList = ["R", ...zones];

function Controls({ data, change }) {
  return (
    <div className="dispatch-controls" role="group" aria-label="调整示例数据">
      {[...zones, "open"].map((k) => {
        const name = k === "open" ? "球场开放" : k + " 区作业";
        const value = data[k];
        const [min, max] = limits[k];
        const delta = step(k);
        return (
          <div className="time-control" key={k}>
            <span>{name}</span>
            <div>
              <button
                aria-label={name + "减少 " + delta + " 分钟"}
                disabled={value <= min}
                onClick={() => change({ [k]: value - delta })}
              >
                −
              </button>
              <output aria-label={name}>{k === "open" ? clock(value) : value + " 分"}</output>
              <button
                aria-label={name + "增加 " + delta + " 分钟"}
                disabled={value >= max}
                onClick={() => change({ [k]: value + delta })}
              >
                +
              </button>
            </div>
          </div>
        );
      })}
      <button className="dispatch-reset" onClick={() => change(initial)}>
        <Icon name="restore" size={15} />
        重置
      </button>
    </div>
  );
}

function Timeline({ plan, data }) {
  const scale = Math.max(plan.finish, data.open);
  return (
    <div className="dispatch-result" aria-live="polite" aria-atomic="true">
      <div className="eta-title">预计交场</div>
      <div className="eta">
        <strong>{clock(plan.finish)}</strong>
        <span data-late={plan.slack < 0}>{status(plan.slack)}</span>
      </div>
      {plan.runs.map((r, i) => (
        <div className={"run run-" + i} key={i}>
          <div className="run-caption">
            <span>{i + 1} 号车</span>
            <span>{r.stops.join(" → ")}</span>
            <b>{clock(r.elapsed)} 回站</b>
          </div>
          <div className="run-track" aria-hidden="true">
            {r.legs.map((l) => (
              <div key={l.to} style={{ width: (100 * (l.travel + l.work)) / scale + "%" }}>
                <span style={{ width: (100 * l.travel) / (l.travel + l.work) + "%" }} />
              </div>
            ))}
            <i style={{ left: (100 * data.open) / scale + "%" }} />
          </div>
        </div>
      ))}
      <div className="run-key">
        <span>转场</span>
        <span>割草</span>
        <span>{clock(data.open)} 开放</span>
      </div>
    </div>
  );
}

function Comparison({ choices, selected, change }) {
  const fastest = [...choices].sort((a, b) => a.finish - b.finish || a.drive - b.drive)[0];
  const shortest = [...choices].sort((a, b) => a.drive - b.drive)[0];
  const possible = choices.filter((c) => c.slack >= 0);
  const label = (p) => "方案 " + num(choices.indexOf(p));
  const conflict = shortest.finish > fastest.finish;
  const [a, b] = selected.runs;
  const delay = Math.abs(a.elapsed - b.elapsed);
  const next = selected !== fastest ? fastest : conflict ? shortest : choices.find((c) => c !== selected);
  return (
    <section className="dispatch-analysis" aria-labelledby="dispatch-reason">
      <h2 id="dispatch-reason">
        {!possible.length
          ? "三种分工都赶不上，最少还差 " + -fastest.slack + " 分钟"
          : possible.length === 1
            ? "只有" + label(fastest) + " 能按时交场"
            : possible.length === 3
              ? "三种分工都能按时交场"
              : possible.map(label).join("、") + " 能按时交场"}
      </h2>
      <p>
        让 1 号车依次割 {fastest.pair[0]}、{fastest.pair[1]} 两区，2 号车单独割 {fastest.solo} 区，最早{" "}
        {clock(fastest.finish)} 交场。
        {conflict ? (
          <>
            与转场用时最少的{label(shortest)} 相比，{label(fastest)} 两车转场合计多花 {fastest.drive - shortest.drive}{" "}
            分钟，却能早 {shortest.finish - fastest.finish} 分钟交场。
          </>
        ) : (
          <>这样两车转场合计只需 {fastest.drive} 分钟，也是三种分工中最少的。</>
        )}
        {possible.length === 0 && (
          <>
            若开放时间不变，按{label(fastest)} 最迟要在 {clock(fastest.slack)} 发车。
          </>
        )}
      </p>
      <div className="dispatch-calc">
        <div className="dispatch-calc-head">
          <h3>{label(selected)} · 回站时间怎么算？</h3>
          <button onClick={() => change({ pair: next.pair })}>
            对比{label(next)} <Icon name="arrow" size={14} />
          </button>
        </div>
        {selected.runs.map((r, i) => (
          <div className={"dispatch-equation run-" + i} key={i}>
            <strong>{i + 1} 号车</strong>
            <div>
              {r.legs.map((l) => (
                <span key={l.to}>
                  {l.to === "R" ? "回站" : "到 " + l.to + " 区"} {l.travel} 分{l.work > 0 && <>，割 {l.work} 分</>}
                </span>
              ))}
            </div>
            <b>{r.elapsed} 分钟</b>
          </div>
        ))}
        <p>
          {delay === 0
            ? "两台车同时回站。"
            : (a.elapsed > b.elapsed ? "1" : "2") + " 号车晚回站 " + delay + " 分钟，决定了交场时间。"}
          从 07:00 起算，{selected.finish} 分钟后是 {clock(selected.finish)}。
        </p>
      </div>
    </section>
  );
}

function Assumptions({ selected }) {
  const routes = selected.runs.map((r) => ["R", ...r.stops, "R"].join(""));
  return (
    <aside className="dispatch-method">
      <h3>
        转场用时 <small>分钟</small>
      </h3>
      <table aria-label="各地点间的示例转场分钟数">
        <thead>
          <tr>
            <th scope="col">起点</th>
            {areaList.map((x) => (
              <th key={x} scope="col">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {areaList.map((x) => (
            <tr key={x}>
              <th scope="row">{x}</th>
              {areaList.map((y) => (
                <td key={y} data-run={routes.findIndex((route) => route.includes(x + y))}>
                  {x === y ? "—" : transfer[x][y]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>按行看起点，按列看终点。橙色是 1 号车的路线，蓝色是 2 号车的路线。</p>
      <p>
        两车效率相同，往返用时相等，每台车至少割一区，地块不可拆分。交换车号或反向行驶不改变用时，因此只需比较三种分工。
      </p>
      <p>教学数据，未计入充电和避让等待。</p>
    </aside>
  );
}

export function AssignmentLab({ sources }) {
  const params = useSearchParams();
  const path = usePathname();
  const data = readCase(params.get("case")) ?? initial;
  const choices = plans(data);
  const selected = choices.find((c) => c.pair === data.pair);
  function change(fields) {
    const key = caseKey({ ...data, ...fields });
    window.history.replaceState(null, "", path + (key === caseKey(initial) ? "" : "?case=" + key));
  }
  return (
    <>
      <section className="dispatch-lab" aria-label="球场分工模拟">
        <div className="dispatch-scenario">
          <div className="dispatch-choices" role="group" aria-label="切换分工">
            <h2>
              选择分工 <small>示例数据</small>
            </h2>
            {choices.map((p, i) => (
              <button
                key={p.pair}
                aria-label={
                  "方案 " +
                  num(i) +
                  "，1 号车割 " +
                  p.pair[0] +
                  "、" +
                  p.pair[1] +
                  " 区，2 号车割 " +
                  p.solo +
                  " 区，" +
                  status(p.slack)
                }
                aria-pressed={p === selected}
                onClick={() => change({ pair: p.pair })}
              >
                <span className="dispatch-pair">
                  <span>{num(i)}</span>
                  <b>
                    {p.pair[0]} → {p.pair[1]}
                  </b>
                  <i /> <b>{p.solo}</b>
                </span>
                <span className="dispatch-time">
                  <b>{clock(p.finish)}</b>
                  <span data-late={p.slack < 0}>{status(p.slack)}</span>
                </span>
              </button>
            ))}
          </div>
          <AssignmentField plan={selected} minutes={data} />
          <Timeline plan={selected} data={data} />
        </div>
        <Controls data={data} change={change} />
      </section>
      <div className="dispatch-reading">
        <Comparison choices={choices} selected={selected} change={change} />
        <Assumptions selected={selected} />
        <section className="dispatch-references" id="references">
          <h2>
            <Icon name="book" />
            查阅文章 <span className="counter">{sources.length}</span>
          </h2>
          <p>
            先看分配成本，再看车队总路程与最长路线的区别。读到时间窗时，留意原文约束的是到达时间，这里要求两台车都已回站。
          </p>
          <ul className="source-list">
            {sources.map((source) => (
              <SourceRow
                key={source.id}
                source={source}
                topics={topics}
                from={"?from=assignment&case=" + caseKey(data)}
              />
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

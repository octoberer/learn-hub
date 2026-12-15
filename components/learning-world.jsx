"use client";

import { useState } from "react";
import Link from "next/link";
import { worlds, levelDone, levelKey, levelUnlocked, worldPath, worldProgress } from "../lib/worlds.js";
import { runZustand } from "../lib/zustand-lab.js";
import { useGame } from "./game-frame.jsx";
import { Intro, Meter } from "./game-ui.jsx";

const experiments = { zustand: runZustand };

function Source({ source }) {
  return <a className="source-link" href={source.href} target="_blank" rel="noreferrer">{source.label}</a>;
}

function Architecture({ world, active }) {
  return <ol className="architecture" aria-label="架构路径">
    {world.nodes.map((node) => <li key={node.id} className={active === node.id ? "active" : ""}
      aria-current={active === node.id ? "step" : undefined}>
      <strong>{node.name}</strong><span>{node.detail}</span>
    </li>)}
  </ol>;
}

export function ProjectMap({ children }) {
  const { progress } = useGame();
  return <>
    <Intro title="项目地图" subtitle="从业务场景理解技术原理，或进入开源项目，读源码、动手实验。" />
    {children}
    <div className="study-grid">{worlds.map((world) => {
      const count = worldProgress(world, progress);
      return <section key={world.id} className="panel study-world">
        <div className="intro"><div>
          <div className="study-meta">{world.project} · {world.version}</div>
          <h2>{world.title}</h2>
          <p className="muted">{world.goal}</p>
        </div></div>
        <Architecture world={world} />
        <div className="study-footer">
          <div className="study-progress">
            <div className="meter-title"><span>{count} / {world.levels.length} 关</span><span className="muted">{world.time}</span></div>
            <Meter done={count} total={world.levels.length} />
          </div>
          <Link className="button primary" href={worldPath(world)}>{count ? "继续探索" : "进入世界"}</Link>
        </div>
      </section>;
    })}</div>
  </>;
}

export function LearningWorld({ world }) {
  const { progress } = useGame();
  const next = world.levels.find((level) => !levelDone(progress, world, level));
  return <>
    <p className="study-back"><Link href="/">项目地图</Link><span>{world.project} · {world.version}</span></p>
    <Intro title={world.title} subtitle={world.goal} />
    <div className="study-grid">
      <section className="panel">
        <h2>先看架构</h2>
        <Architecture world={world} />
        <div className="source-list">{world.resources.map((source) => <Source key={source.href} source={source} />)}</div>
      </section>
      <section className="panel">
        <h2>关卡</h2>
        <div className="region-quests study-levels">{world.levels.map((level) => {
          const done = levelDone(progress, world, level);
          const unlocked = levelUnlocked(world, level, progress);
          return <Link key={level.id} className="quest-link" href={worldPath(world, level)}>
            <span><strong>{level.title}</strong><small>{level.goal}</small></span>
            <span className={`quest-status ${done ? "done" : unlocked ? "current" : ""}`}>
              {done ? "已通关" : unlocked ? "可挑战" : "待解锁"}
            </span>
          </Link>;
        })}</div>
        {next && <Link href={worldPath(world, next)} className="button primary action-stack">开始下一关</Link>}
      </section>
    </div>
  </>;
}

function ReadAndPredict({ level, prediction, setPrediction, onRun }) {
  return <div className="quest-main">
    <section className="panel">
      <h2>源码从这里读</h2>
      <p className="mission-goal">{level.entry}</p>
      <div className="source-list"><Source source={level.source} /></div>
    </section>
    <section className="panel">
      <h2>先猜一次</h2>
      <p className="mission-goal">{level.setup}</p>
      <fieldset className="prediction" aria-label="运行结果预测">
        <legend>{level.question}</legend>
        <div className="step-list">{level.options.map((option) => <label className="step" key={option.id}>
          <input type="radio" name="prediction" value={option.id} checked={prediction === option.id}
            onChange={() => setPrediction(option.id)} />{option.label}
        </label>)}</div>
      </fieldset>
      <button type="button" className="button primary action-stack" disabled={!prediction} onClick={onRun}>
        运行真实 API
      </button>
    </section>
  </div>;
}

function ExperimentPanel({ world, result, level, step, setStep, correct, next, completed }) {
  return <section className="panel">
    <h2>运行轨迹</h2>
    <Architecture world={world} active={result?.trace[step]?.node} />
    {result ? <>
      <div className="learn-metrics" aria-label="实际结果">
        {result.results.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <p className={correct ? "good" : "muted"} role="status">{correct
        ? "预测吻合，已通关。" : "预测和运行结果有差异。沿着下方轨迹找一下原因，再试一次。"}</p>
      <ol className="trace-list" aria-label="按序查看实际执行过程">{result.trace.map(({ text }, index) =>
        <li key={index}><button type="button" aria-pressed={index === step} onClick={() => setStep(index)}>
          <span aria-hidden="true">{index + 1}</span>{text}
        </button></li>)}</ol>
      <p className="study-explanation">{level.explanation}</p>
      {completed && <Link href={worldPath(world, next)} className="button primary action-stack">
        {next ? "前往下一关" : "返回世界"}
      </Link>}
    </> : <p className="muted study-explanation">运行后可以逐步点亮架构上的节点，查看每一步的实际读数。</p>}
  </section>;
}

export function LearningLevel({ world, level }) {
  const { progress, ready, save, setStatus } = useGame();
  const [prediction, setPrediction] = useState("");
  const [result, setResult] = useState(null);
  const [step, setStep] = useState(0);
  const index = world.levels.indexOf(level);
  const next = world.levels[index + 1];
  const completed = levelDone(progress, world, level);
  const unlocked = ready && levelUnlocked(world, level, progress);
  const correct = result?.answer === prediction;

  function select(answer) {
    setPrediction(answer);
    setResult(null);
  }

  function run() {
    const observation = experiments[world.id](level.id);
    setResult(observation);
    setStep(0);
    if (observation.answer !== prediction || completed) return;
    const now = new Date().toISOString();
    const saved = save((current) => ({
      ...current,
      learning: { ...current.learning, [levelKey(world, level)]: now },
    }));
    if (saved) setStatus("已解锁" + (next ? next.title : "世界完成记录"));
  }

  return <>
    <p className="study-back"><Link href={worldPath(world)}>{world.title}</Link>
      <span>第 {index + 1} / {world.levels.length} 关{completed ? " · 已通关" : ""}</span></p>
    <Intro title={level.title} subtitle={level.goal} />
    {unlocked ? <div className="learning-layout">
      <ReadAndPredict level={level} prediction={prediction} setPrediction={select} onRun={run} />
      <ExperimentPanel world={world} level={level} result={result} step={step} setStep={setStep}
        correct={correct} next={next} completed={completed} />
    </div> : <section className="panel gate-panel">
      <p className="muted">{ready ? `完成「${world.levels[index - 1].title}」后解锁本关。` : "正在读取进度。"}</p>
      {ready && <Link className="button" href={worldPath(world, world.levels[index - 1])}>查看前置关卡</Link>}
    </section>}
  </>;
}

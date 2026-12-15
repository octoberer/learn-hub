import test from "node:test";
import assert from "node:assert/strict";
import { lessons } from "../content/fleet.js";
import { topics, sources } from "../lib/atlas.js";
import { fleetStages, fleetPath, editFleet, readFleet, fleetStatus, maxFleetNote } from "../lib/fleet.js";
import { coverage, evaluatePlans, groundArea, plans, rankAllocations, replay, schedule } from "../lib/fleet-model.js";
import { safeReturnPath } from "../lib/paths.js";
import { emptyProgress, hasProgress } from "../lib/progress.js";

test("章节可回跳，目录、交互自测和阅读引用一一对应", () => {
  assert.equal(safeReturnPath("/fleet"), "/fleet");
  assert.deepEqual(fleetStages.map(s=>s.id), Object.keys(lessons));
  for (const stage of fleetStages) {
    assert.equal(safeReturnPath(fleetPath(stage)), fleetPath(stage));
    assert.ok(topics.some(topic=>topic.slug === stage.topic));
    const { reading, check } = lessons[stage.id];
    assert.ok(reading.length >= 2);
    for (const [key, hint] of reading) assert.ok(sources[key]?.url && hint, key);
    assert.ok(check.options[check.answer]);
    for (const [label, why] of check.options) assert.ok(label && why);
  }
  for (const arg of ["//evil","/fleet//evil","/fleet/../log","/fleet/ground?next=//x","/fleet/%2e%2e"]) {
    assert.equal(safeReturnPath(arg), "/");
  }
});

test("全范围水域宽度都满足面积守恒，换方向保留直行距离但不保留掉头次数", () => {
  for (let width=0; width<=20; width++) {
    const {net, excluded} = groundArea(width);
    assert.equal(net + excluded,800);
    if(width) assert.equal(groundArea(width-1).net - net,20);
  }
  for (const long of [true,false]) {
    const result=coverage(long);
    assert.equal(result.distance * 2,groundArea(10).net);
    assert.equal(result.turns,long ? 9 : 14);
    assert.equal(result.seconds,long ? 600 : 650);
  }
});

test("全部转场取值都覆盖四块地恰好一次，完工临界点为 10 分钟", () => {
  for (let t=0;t<=24;t++) {
    const [fixed,split]=plans.map(plan=>schedule(plan,t));
    for(const option of [fixed,split]){
      const keys=option.vehicles.flatMap(v=>v.segments.map(x=>x.key)).filter(k=>k!=="转场");
      assert.deepEqual(keys.sort(),["A","B","C","D"]);
    }
    assert.equal(fixed.finish,40);
    assert.equal(fixed.total,60);
    assert.equal(split.total,60+2*t);
    assert.equal(split.finish*2,split.total);
    assert.equal(Math.sign(split.finish-fixed.finish),Math.sign(t-10));
    if(t<6) continue;
    const [base,trial]=evaluatePlans(t);
    assert.deepEqual(base.days,[40,40,40,40]);
    assert.equal(base.onTime,4);
    assert.equal(trial.worst,split.finish);
    assert.equal(trial.onTime,t<=10?4:3);
    // The first three mornings save 4 minutes each. A 12-minute delay on
    // the fourth morning cancels all of those savings (30 + 22 = 52).
    assert.equal(Math.sign(trial.mean-base.mean),Math.sign(t-22));
    assert.equal(trial.mean * 4,108 + trial.worst);
  }
});

test("补传历史不覆盖当前采样，副本不增加记录", () => {
  assert.equal(replay(0).newest,undefined);
  assert.equal(replay(2).last.area,120);
  assert.equal(replay(2).newest.area,240);
  assert.equal(replay(3).kept,replay(2).kept);
  for (let n=1;n<=3;n++) assert.equal(replay(n).newest.seq,12);
});

test("所有 256 种进度在写入和读回后都能从首个未读章继续，撤销不丢笔记", () => {
  const doneAt="2026-12-15T06:00:00.000Z";
  for (let mask=0;mask<2**fleetStages.length;mask++) {
    let p=emptyProgress();
    const left=[];
    for (const [i,stage] of fleetStages.entries()) {
      if(mask & (1<<i)) p=editFleet(p,stage.id,{doneAt});
      else left.push(stage.id);
    }
    p=editFleet(p,"ground",{note:"边界与水域"});
    const saved=readFleet(JSON.parse(JSON.stringify(p.fleet)));
    assert.deepEqual(saved,p.fleet);
    const status=fleetStatus({fleet:saved});
    assert.equal(status.count,fleetStages.length-left.length);
    assert.equal(status.next?.id,left[0]);
    const undo=editFleet(p,"ground",{doneAt:null});
    assert.equal(undo.fleet.ground.note,"边界与水域");
    assert.ok(hasProgress(undo));
    assert.equal(fleetStatus(undo).next.id,"ground");
  }
  assert.deepEqual(readFleet(undefined),{});
  assert.deepEqual(readFleet({other:true,ground:{doneAt:"bad",note:42}}),{});
  assert.equal(readFleet({ground:{note:"草".repeat(5000)}}).ground.note.length,maxFleetNote);
});

test("穷举每一种归属，选择符合当前目标的最优方案", () => {
  for (let t=0; t<=20; t++) {
    for (const deadline of [false,true]) {
      const rows = rankAllocations(t,deadline);
      const signatures = new Set();
      for (const { vehicles } of rows) {
        const assigned = vehicles.map(v=>v.segments.map(s=>s.key).filter(k=>k!=="转场"));
        assert.deepEqual(assigned.flat().sort(),["A","B","C","D"]);
        signatures.add([...assigned[0]].sort().join(""));
        for (const [i, car] of vehicles.entries()) {
          const remote = assigned[i].some(plot=>(i===0 ? "CD":"AB").includes(plot));
          assert.equal(car.segments.filter(s=>s.key==="转场").length,Number(remote));
        }
      }
      assert.equal(rows.length,16);
      assert.equal(signatures.size,16);
      // A 30/30 split requires both cars to cross. All other splits take at least 40 min.
      const best=rows[0];
      assert.equal(best.finish,deadline && t>0 ? 40 : Math.min(30+t,40));
      assert.equal(best.total,deadline || t>=10 ? 60 : 60+2*t);
      if(deadline) assert.ok(best.onTime);
    }
  }
});

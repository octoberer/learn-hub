import test from "node:test";
import assert from "node:assert/strict";
import { sources, topics } from "../content/library.js";
import { mowerSources } from "../content/mower-sources.js";
import { ancestors, hasSubtopics, knowledge, topicHref, topicTree, visibleTopicIds } from "../content/knowledge.js";
import { mowerHref, mowerPart, mowerParts, mowerPartsFor, mowerPath, mowerSourceIds } from "../content/mower.js";
import { connections, filterSources, relationTypes } from "../lib/library.js";
import { safeReturnPath } from "../lib/paths.js";
import { resolveCatalog } from "../lib/documents.js";
import { studyPlainText, studyRuns, studySourceIds } from "../lib/study-text.js";
import { chargingSteps, feedbackSteps } from "../lib/guide-events.js";

test("map sections describe a scope independent of their children and direct articles", () => {
  assert.equal(new Set(mowerParts.map(mowerHref)).size, mowerParts.length);
  const empty = visibleTopicIds([]);
  for (const part of mowerParts) {
    assert.match(part.id, /^[a-z][a-z-]+$/);
    assert.ok(part.name && part.summary && part.scope, part.id);
    assert.ok(!part.question && !part.example && !part.matrix, part.id);
    const node = knowledge.find((t) => t.id === part.id);
    assert.equal(node.parentId, "mower");
    assert.equal(topicHref(node), mowerHref(part) + "#reading");
    assert.equal(empty.has(node.id), true);
    const children = knowledge.filter((t) => t.parentId === part.id);
    assert.ok(children.length > 1, part.id);
    assert.equal(new Set(children.map(topicHref)).size, children.length);
  }
  assert.deepEqual(knowledge.filter(t => t.parentId === "machine").map(t => t.id), ["layout", "battery", "cutting"]);
  const cutting = knowledge.find((t) => t.id === "cutting");
  assert.match(cutting.question, /从电池到刀片/);
  assert.equal(empty.has(cutting.id), false);
  assert.equal(visibleTopicIds([{ id: "motor" }]).has(cutting.id), true);
  const onlyArticles = topicTree(knowledge.map((t) => ({ ...t, available: empty.has(t.id) })));
  assert.equal(onlyArticles[0].children.length, mowerParts.length);
  for (const part of onlyArticles[0].children) {
    assert.deepEqual(part.children, []);
  }
});

test("a nested topic remains reachable even when the broader topic has lost its own articles", () => {
  const branch = [
    { id: "root", sources: [] },
    { id: "middle", parentId: "root", sources: ["retired"] },
    { id: "visible", parentId: "middle", sources: ["live"] },
    { id: "hidden", parentId: "middle", sources: ["retired"] },
  ];
  assert.deepEqual(visibleTopicIds([{ id: "live" }], branch), new Set(["root", "middle", "visible"]));
});

test("article lists follow containment alone, including when a study is subdivided later", () => {
  for (const part of mowerParts) assert.equal(hasSubtopics(part), true);
  const current = knowledge.find(t => t.id === "cutting");
  const future = { id: "cutting-height", parentId: "cutting", sources: [] };
  assert.ok(current.sources.length > 0);
  assert.equal(hasSubtopics(current), false);
  assert.equal(hasSubtopics(current, [...knowledge, future]), true);
  assert.equal(hasSubtopics(future, [...knowledge, future]), false);
});

test("catalog links wrap the intended words without interrupting the sentence", () => {
  const sentence = "从[电池](/sources/battery-pack)到[刀盘](/sources/blade-disc)，电能如何传递？";
  assert.deepEqual(studyRuns(sentence), [
    { text: "从" }, { sourceId: "battery-pack", text: "电池" }, { text: "到" },
    { sourceId: "blade-disc", text: "刀盘" }, { text: "，电能如何传递？" },
  ]);
  assert.equal(studyPlainText(sentence), "从电池到刀盘，电能如何传递？");
  assert.deepEqual(studySourceIds(sentence, sentence), ["battery-pack", "blade-disc"]);
  assert.deepEqual(studySourceIds("其他文字", "[其他站点](https://example.com/)", "[跳转](/sources/../)"), []);
});

test("inline links cover each source and follow the event being demonstrated", () => {
  for (const study of knowledge.filter(t => !hasSubtopics(t))) {
    assert.equal(new Set(study.sources).size, study.sources.length);
    for (const id of study.sources) {
      const source = sources.find(s => s.id === id);
      assert.ok(source?.section && source?.label && source?.publisher, id);
    }
  }
  for (const [id, scenarios] of [
    ["charging", [chargingSteps(true), chargingSteps(false)]],
    ["feedback", ["current", "stale", "other"].map(feedbackSteps)],
  ]) {
    const topic = knowledge.find(t => t.id === id);
    for (const steps of scenarios) {
      for (const step of steps) assert.equal(studySourceIds(step.why).length, 1, step.event);
      const refs = studySourceIds(topic.lead, ...steps.map(step => step.why));
      assert.deepEqual(new Set(refs), new Set(topic.sources));
    }
  }
});

test("topics have one path, and search preserves all levels without unrelated peers", () => {
  for (const topic of knowledge) {
    assert.equal(knowledge.filter((t) => t.id === topic.id).length, 1);
    assert.equal(ancestors(topic).at(-1)?.id, topic.parentId);
  }
  const topics = [
    ...knowledge,
    { id: "dock", parentId: "charging", name: "预约充电位" },
    { id: "other", name: "其他" },
  ].map((t) => ({ ...t, available: true }));
  assert.deepEqual(
    ancestors(topics.at(-2), topics).map((t) => t.id),
    ["mower", "coverage", "charging"],
  );
  const result = topicTree(topics, "预约充电位");
  assert.deepEqual(
    result.map((t) => t.id),
    ["mower"],
  );
  assert.deepEqual(
    result[0].children.map((t) => t.id),
    ["coverage"],
  );
  assert.equal(result[0].children[0].children[0].id, "charging");
  assert.equal(result[0].children[0].children[0].children[0].id, "dock");
  assert.equal(topicTree(topics).length, 2);
  assert.equal(topicTree(topics, "不存在此专题").length, 0);
  assert.throws(() => ancestors({ parentId: "other" }, [{ id: "other", parentId: "other" }]));
});

test("focused topics link to the correct section and use its published sources", () => {
  const children = knowledge.filter((t) => mowerPart(t.parentId));
  for (const [id, part] of [
    ["charging", "coverage"],
    ["feedback", "app"],
    ["assignment", "fleet"],
  ]) {
    assert.equal(children.find((t) => t.id === id)?.parentId, part, id);
  }
  for (const child of children) {
    const parent = mowerPart(child.parentId);
    assert.ok(parent && child.name && child.question && child.lead && child.sources.length);
    assert.ok(child.sources.every((id) => mowerSourceIds.has(id)));
  }
});

test("the guide reuses catalog records and supports links in both directions", () => {
  const catalog = new Map(sources.map((source) => [source.id, source]));
  for (const part of mowerParts) {
    assert.ok(part.sources.length);
    assert.equal(new Set(part.sources).size, part.sources.length);
    for (const id of part.sources) {
      assert.ok(catalog.has(id), id);
      assert.ok(mowerPartsFor(catalog.get(id)).includes(part));
    }
  }
  for (const source of mowerSources) {
    assert.equal(catalog.get(source.id), source);
    assert.ok(filterSources(sources, topics, { query: source.label }).includes(source));
    for (const [id, , type] of source.related) {
      assert.ok(relationTypes.includes(type));
      assert.ok(connections(catalog.get(id), sources).some((link) => link.id === source.id));
    }
  }
});

test("current reference lists exclude retired material and follow each question's scope", () => {
  const live = new Set(resolveCatalog([]).curated.map(s => s.id));
  for (const id of mowerSourceIds) assert.ok(live.has(id), id);
  assert.ok(mowerPart("field").sources.includes("course-crew"));
  assert.ok(mowerPart("location").sources.includes("robot-footprint"));
  assert.deepEqual(mowerPart("fleet").sources, ["assignment", "routes", "windows"]);
  assert.deepEqual(mowerPartsFor(sources.find(s => s.id === "charging-dock")), [mowerPart("coverage")]);
  assert.deepEqual(mowerPartsFor(sources.find(s => s.id === "can-bus")), []);
});

test("shared references and direct member links appear once per relevant branch", () => {
  const shared = sources.find((source) => source.id === "ordering");
  const expected = [mowerPart("app"), mowerPart("cloud")];
  assert.deepEqual(mowerPartsFor(shared), expected);
  const member = { id: "u-demo", uploaded: "2026-12-24", topics: shared.topics, related: [] };
  assert.deepEqual(mowerPartsFor(member), []);
  member.related = [["ordering"], ["ros-action"]];
  assert.deepEqual(mowerPartsFor(member), expected);
  assert.ok(!mowerSourceIds.has(member.id));
});

test("arrival and docking are distinct from charging, timeout does not free the bay", () => {
  const success = chargingSteps(false);
  const blocked = chargingSteps(true);
  assert.deepEqual(success.slice(0, 4), blocked.slice(0, 4));
  assert.deepEqual(success.map(s => s.owner), [1, 1, 1, 1, 1, 2]);
  assert.deepEqual(success.filter(s => s.charging).map(s => s.first), ["充电中"]);
  assert.ok(blocked.every(s => s.owner === 1 && !s.charging));
  assert.equal(blocked.at(-1).second, "排队中");
});

test("only a newer message for the current task can update the displayed progress", () => {
  const steps = feedbackSteps("current");
  assert.deepEqual(steps.slice(0, 3).map(s => s.state), ["已发送", "已接单", "作业中"]);
  assert.equal(steps.at(-1).percent, 75);
  for (const mode of ["stale", "other"]) {
    const frame = feedbackSteps(mode).at(-1);
    assert.ok(frame.warning);
    assert.deepEqual([frame.task, frame.state, frame.percent, frame.version], ["T42", "作业中", 60, 3]);
  }
});

test("sign-in accepts only the guide and its canonical branch URLs", () => {
  assert.equal(safeReturnPath(mowerPath), mowerPath);
  for (const part of mowerParts) {
    assert.equal(safeReturnPath(mowerHref(part)), mowerPath + "?part=" + part.id);
  }
  for (const suffix of [
    "?part=unknown",
    "?part=fleet&next=//example.org",
    "/../overview",
    "?part=fleet#anchor",
    "?part=fleet%0a",
  ]) {
    assert.equal(safeReturnPath(mowerPath + suffix), "/");
  }
});

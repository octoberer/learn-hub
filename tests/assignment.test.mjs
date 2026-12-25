import test from "node:test";
import assert from "node:assert/strict";
import { assignmentPath, caseKey, clock, initial, plans, readCase, transfer, zones } from "../lib/assignment.js";
import { safeReturnPath } from "../lib/paths.js";

test("the earliest handover and the least combined travel are different in the teaching example", () => {
  const choices = plans(initial);
  assert.deepEqual(
    choices.map((c) => [c.pair, c.drive, c.runs[0].elapsed, c.runs[1].elapsed, clock(c.finish), c.slack]),
    [
      ["AB", 30, 59, 51, "07:59", 1],
      ["AC", 31, 74, 37, "08:14", -14],
      ["BC", 26, 78, 28, "08:18", -18],
    ],
  );
  assert.equal(plans({ ...initial, open: 59 })[0].slack, 0);
  const [fastest] = plans({ ...initial, open: 58 });
  assert.equal(clock(fastest.slack), "06:59");
  const shorter = plans({ ...initial, C: 10 });
  assert.deepEqual(shorter.map(p => p.finish), [59, 49, 53]);
  assert.equal(shorter.sort((a, b) => a.finish - b.finish)[0].pair, "AC");
  const longerA = plans({ ...initial, A: 35, B: 20, C: 10 });
  assert.equal(longerA.sort((a, b) => a.finish - b.finish)[0].pair, "BC");
});

test("every split covers all zones once and includes the full return to R", () => {
  for (const [from, row] of Object.entries(transfer))
    for (const to of Object.keys(row)) assert.equal(row[to], transfer[to][from]);
  for (let A = 5; A <= 60; A += 5)
    for (let B = 5; B <= 60; B += 5)
      for (let C = 5; C <= 60; C += 5) {
        const choices = plans({ A, B, C, open: 60 });
        assert.deepEqual(
          choices.map((c) => c.finish),
          [Math.max(A + B + 14, C + 16), Math.max(A + C + 19, B + 12), Math.max(B + C + 18, A + 8)],
        );
        for (const c of choices) {
          assert.deepEqual(c.runs.flatMap((r) => r.stops).sort(), zones);
          assert.equal(c.runs[0].elapsed + c.runs[1].elapsed, c.drive + A + B + C);
          assert.ok(c.runs.every((r) => r.legs.at(-1).to === "R"));
        }
      }
});

test("signed-in readers can resume only valid assignment scenarios", () => {
  assert.equal(safeReturnPath("/guides?tab=team"), "/guides?tab=team");
  const sample = { ...initial, pair: "AC", open: 58 };
  assert.deepEqual(readCase(caseKey(sample)), sample);
  const url = assignmentPath + "?case=" + caseKey(sample);
  assert.equal(safeReturnPath(url), url);
  for (const invalid of [
    "CC-20-25-35-60",
    "AB-0-25-35-60",
    "AB-7-25-35-60",
    "BC-5-60-5-151",
    "AB-20-25-35-60&next=/",
  ]) {
    assert.equal(readCase(invalid), null);
    assert.equal(safeReturnPath(assignmentPath + "?case=" + invalid), "/");
  }
});

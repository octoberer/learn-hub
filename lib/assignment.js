// Teaching example only. Minutes from 07:00, including the final return to R.
export const zones = ["A", "B", "C"];
export const transfer = {
  R: { R: 0, A: 4, B: 6, C: 8 },
  A: { R: 4, A: 0, B: 4, C: 7 },
  B: { R: 6, A: 4, B: 0, C: 4 },
  C: { R: 8, A: 7, B: 4, C: 0 },
};
export const initial = { pair: "AB", A: 20, B: 25, C: 35, open: 60 };
export const assignmentPath = "/guides/knowledge/assignment";
export const limits = { A: [5, 60], B: [5, 60], C: [5, 60], open: [30, 150] };
export const step = (key) => (key === "open" ? 1 : 5);
export const clock = (minutes) => {
  const total = 7 * 60 + minutes;
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
};
export const caseKey = ({ pair, A, B, C, open }) => [pair, A, B, C, open].join("-");

export function readCase(key) {
  if (typeof key !== "string" || !/^(AB|AC|BC)(-\d{1,3}){4}$/.test(key)) return null;
  const [pair, A, B, C, open] = key.split("-");
  const data = { pair, A: +A, B: +B, C: +C, open: +open };
  if (key !== caseKey(data)) return null;
  return Object.entries(limits).every(
    ([key, [min, max]]) => data[key] >= min && data[key] <= max && data[key] % step(key) === 0,
  )
    ? data
    : null;
}

function run(stops, minutes) {
  let elapsed = 0,
    drive = 0,
    previous = "R";
  const legs = [...stops, "R"].map((to) => {
    const travel = transfer[previous][to];
    previous = to;
    const work = to === "R" ? 0 : minutes[to];
    const leg = { to, travel, work };
    drive += travel;
    elapsed += travel + work;
    return leg;
  });
  return { stops, legs, drive, elapsed };
}

// Identical machines, each must work. With symmetric travel times, swapping
// machines or reversing a two-stop loop cannot change the result.
export function plans(minutes) {
  return ["AB", "AC", "BC"].map((pair) => {
    const solo = zones.find((z) => !pair.includes(z));
    const runs = [run([...pair], minutes), run([solo], minutes)];
    const finish = Math.max(...runs.map((r) => r.elapsed));
    return { pair, solo, runs, finish, slack: minutes.open - finish, drive: runs[0].drive + runs[1].drive };
  });
}

import { Robot, Tree } from "./mower-field.jsx";
import { zones } from "../lib/assignment.js";

const plots = {
  A: "M22 156C16 107 66 62 120 59Q162 55 177 99L202 174C220 226 171 256 107 245C61 237 27 223 22 156Z",
  B: "M177 64C177 19 224 12 287 15C354 18 393 32 381 83Q367 145 319 152L241 146C212 144 191 116 177 64Z",
  C: "M385 120C409 55 488 53 523 110Q555 164 514 216C480 260 364 262 360 205C356 176 373 152 385 120Z",
};
const labels = { A: [107, 105], B: [279, 54], C: [456, 110] };
const robots = { A: [104, 158, -26], B: [280, 104, 10], C: [454, 164, 20] };
// Each route runs R → first zone → optional second zone → R.
// Distinct outbound and inbound curves keep both directions visible.
const out = { A: "M253 268Q121 273 104 158", B: "M268 266Q242 193 280 104", C: "M301 271Q441 270 454 164" };
const between = { AB: "Q182 102 280 104", AC: "Q260 215 454 164", BC: "Q375 100 454 164" };
const back = { A: "Q174 194 264 266", B: "Q315 187 289 266", C: "Q372 207 291 266" };
const paints = ["#b96807", "#176ecc"];

function Route({ run, index }) {
  const [first, second] = run.stops;
  const path = out[first] + (second ? between[first + second] : "") + back[second || first];
  const [x, y, angle] = robots[first];
  return (
    <>
      <path d={path} stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path
        d={path}
        stroke={paints[index]}
        strokeWidth="3.6"
        strokeDasharray={index ? "7 6" : undefined}
        fill="none"
        strokeLinejoin="round"
      />
      <Robot x={x} y={y} angle={angle} scale={0.68} paint={index ? "#81bfff" : "#ffc351"} />
    </>
  );
}

export function AssignmentField({ plan, minutes }) {
  const summary = plan.runs.map((r, i) => i + 1 + " 号车从 R 站到 " + r.stops.join("、") + " 区后回站").join("，");
  return (
    <svg className="dispatch-field" viewBox="0 0 560 315" role="img" aria-label={summary}>
      <defs>
        <pattern id="fairway" width="42" height="42" patternUnits="userSpaceOnUse" patternTransform="rotate(-17)">
          <rect width="42" height="42" fill="#dcf2db" />
          <rect width="21" height="42" fill="#ccebce" />
        </pattern>
      </defs>
      <g fill="none" stroke="#dae5e8" strokeWidth="2.4">
        <path d="M3 111C63 18 117 68 190 19M17 85Q57 41 127 42M365 9C409 47 522 19 554 131M7 235Q131 320 229 287M358 291Q478 301 549 218" />
        <path d="M12 251Q88 306 195 302M411 301Q489 300 544 244" />
      </g>
      {zones.map((z) => {
        const [x, y] = labels[z];
        return (
          <g key={z}>
            <path d={plots[z]} fill="url(#fairway)" stroke="#72b88f" strokeWidth="1.7" />
            <path
              d={plots[z]}
              transform={"translate(" + x + " " + (y + 39) + ") scale(.89) translate(" + -x + " " + (-y - 39) + ")"}
              stroke="#44996c"
              strokeWidth="1.5"
              strokeDasharray="5 5"
              fill="none"
            />
          </g>
        );
      })}
      <path
        d="M53 182H143Q153 182 153 192Q153 202 143 202H74M226 111H332Q342 111 342 100Q342 89 332 89H228M406 186H493Q503 186 503 176Q503 166 493 166H407"
        fill="none"
        stroke="white"
        opacity=".63"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M26 172Q35 132 66 145Q78 150 60 167Q44 181 55 201Q46 221 33 201Z"
        fill="#a4d9e7"
        stroke="#67b1cd"
        strokeWidth="1.4"
      />
      <Tree x={36} y={100} scale={0.92} />
      <Tree x={60} y={77} scale={0.67} />
      <Tree x={158} y={55} scale={0.68} />
      <Tree x={348} y={24} scale={0.72} />
      <Tree x={519} y={110} scale={0.78} />
      <Tree x={535} y={134} scale={0.55} />
      <Tree x={483} y={243} scale={0.95} />
      <Tree x={505} y={224} scale={0.6} />
      <Tree x={79} y={240} scale={0.64} />
      {plan.runs.map((run, i) => (
        <Route key={i} run={run} index={i} />
      ))}
      {zones.map((z) => {
        const [x, y] = labels[z];
        const color = paints[plan.pair.includes(z) ? 0 : 1];
        return (
          <g key={z} transform={"translate(" + x + " " + y + ")"}>
            <rect x="-42" y="-16" width="84" height="32" rx="8" fill="#fff" stroke={color} strokeWidth="1.3" />
            <text x="-24" y="6" fill={color} textAnchor="middle" fontSize="17" fontWeight="700">
              {z}
            </text>
            <text x="12" y="5" textAnchor="middle" fontSize="14" fontWeight="600" fill="#263d50">
              {minutes[z]} 分
            </text>
          </g>
        );
      })}
      <g transform="translate(278 274)">
        <rect x="-44" y="-18" width="88" height="38" rx="8" fill="#334f5f" opacity=".18" />
        <rect x="-44" y="-22" width="88" height="38" rx="8" fill="white" stroke="#355566" strokeWidth="2.4" />
        <path fill="#395665" d="M-41-16h8v26h-8z" />
        <path d="M-18-16-29-1h8l-4 11 14-16h-9Z" fill="#db8c23" />
        <text x="12" y="3" textAnchor="middle" fontSize="16" fontWeight="600" fill="#2c4552">
          R 站
        </text>
      </g>
    </svg>
  );
}

// Coordinates in the field illustration, independent of the order in the guide.
const targets = {
  field: [119, 91], machine: [282, 145], drive: [250, 165], sense: [371, 122],
  location: [210, 55], coverage: [173, 192], app: [64, 215], cloud: [470, 55],
  fleet: [423, 197], updates: [281, 128], diagnosis: [319, 149],
};

export function Robot({ x, y, angle, scale = 1, paint = "#ffc351" }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
    <ellipse cy="6" rx="45" ry="35" fill="#173a35" opacity=".16" />
    {[-1, 1].map(side => <g key={side} transform={`scale(1 ${side})`}>
      <rect x="-35" y="21" width="35" height="15" rx="5" fill="#22323d" />
      <path d="M-28 22v13m6-13v13m6-13v13m6-13v13" stroke="#526471" strokeWidth="3" />
      <rect x="19" y="20" width="17" height="10" rx="4" fill="#22323d" />
    </g>)}
    <path d="M-32-26h54q15 0 18 13v26q-3 13-18 13h-54q-8 0-8-9v-34q0-9 8-9Z" fill="#fff" stroke="#244052" strokeWidth="2.2" />
    <path d="M-34-18h46l12 9V9l-12 9h-46Z" fill={paint} stroke="#244052" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M-28-11v22m5-22v22m5-22v22" stroke="#283f4a" strokeWidth="2" />
    <circle r="11" fill="#263d50" /><circle r="7" fill="#dceaf3" />
    <path d="M30-13q7 13 0 26" stroke="#263d50" strokeWidth="5" fill="none" strokeLinecap="round" />
    <circle cx="32" r="2" fill="#6bf3c2" />
  </g>;
}

export function Tree({ x, y, scale = 1 }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cx="4" cy="5" rx="19" ry="16" fill="#367652" opacity=".16" />
    <path d="M0-18q12-3 13 8 12 6 3 17-1 12-14 10-10 6-15-5-12-4-5-16-1-12 10-11Z"
      fill="#55ac7e" stroke="#268057" strokeWidth="1.4" />
    <circle cx="-4" cy="-4" r="10" fill="#7dcc94" />
  </g>;
}

export function MowerField({ part, number }) {
  const [x, y] = targets[part?.id] ?? [];
  return <svg className="mower-field" viewBox="0 0 560 280" aria-hidden="true">
    <defs>
      <pattern id="mown" width="64" height="66" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
        <rect width="64" height="66" fill="#ddf3de" />
        <rect width="32" height="66" fill="#cfedd2" />
      </pattern>
    </defs>
    <path d="M9 165Q80 157 98 64T266 38Q341 54 383 22T555 40M9 241Q114 274 290 253T548 233"
      fill="none" stroke="#dae4eb" strokeWidth="3" />
    <path d="M66 116C58 57 138 23 229 37C299 48 346 29 422 54C501 80 531 159 486 214C433 271 341 222 267 235C193 246 83 235 82 179Z"
      fill="url(#mown)" stroke="#71b990" strokeWidth="1.5" />
    <path d="M80 114C76 61 151 38 221 50C293 63 353 38 417 67C491 95 508 155 475 204C431 253 345 207 265 221C193 233 98 222 96 178Z"
      stroke="#3c946f" strokeDasharray="5 4" strokeWidth="1.25" fill="none" />
    <path d="M85 111C80 87 130 62 158 88C180 116 145 130 122 126Q87 128 85 111Z" fill="#a2dfae" />
    <path d="M121 111V67l23 8-23 7" fill="#e66a48" stroke="#444e53" strokeLinejoin="round" strokeWidth="1.6" />
    <ellipse cx="121" cy="111" rx="5" ry="2.5" fill="#356654" />
    <path d="M145 198H277a12 12 0 1 0 0-24H156a12 12 0 1 1 0-24h121" fill="none" stroke="#fff" strokeWidth="16" opacity=".82" />
    <path d="M145 198H277a12 12 0 1 0 0-24H156a12 12 0 1 1 0-24h121" fill="none" stroke="#268657" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M195 194l6 4-6 4m30-32-6 4 6 4m-29-32 6 4-6 4" fill="none" stroke="#268657" strokeWidth="2" />
    <path d="M310 146C357 146 339 80 388 80S438 155 462 155Q492 155 472 194L402 198Q334 201 354 168"
      fill="none" stroke="#378a64" strokeDasharray="4 5" strokeWidth="2" />
    <g fill="none" stroke="#6196c8" strokeWidth="1.6" strokeDasharray="4 5">
      <path d="M64 185Q195 82 281 145Q373 14 470 55L423 197" />
      <path d="M210 55L281 145" />
    </g>
    <g transform="translate(210 55)" fill="#fff" stroke="#346b9b" strokeWidth="1.7">
      <path d="M0 12C-30-16 30-16 0 12Z" transform="translate(0 -8)" fill="#457eaf" />
      <circle cy="-12" r="3" stroke="none" /><ellipse cy="7" rx="10" ry="3" fill="none" />
    </g>
    <g transform="translate(470 55)" stroke="#49789f" strokeWidth="1.7" fill="#fff">
      <path d="M-21 10C-36 9-33-11-20-11C-17-30 12-28 14-12C34-17 36 10 21 10Z" />
      <path d="M-9-5h18M-9 1h12" strokeLinecap="round" />
    </g>
    <g transform="translate(64 215) rotate(-9)" stroke="#334d5c">
      <rect x="-20" y="-36" width="40" height="72" rx="6" fill="#fff" strokeWidth="2" />
      <rect x="-15" y="-26" width="30" height="50" rx="2" fill="#ddf5ee" strokeWidth="1.4" />
      <path d="M-5-31h10m-10 60h10" strokeWidth="2" strokeLinecap="round" />
      <path d="M-10-10h20v6h-20v6h20v6h-20" fill="none" stroke="#309362" strokeWidth="2" />
    </g>
    <g transform="translate(139 199)" fill="#536a78" stroke="#354e61" strokeWidth="1.6">
      <path d="M-20-17h21v34h-21z" fill="#e6edf1" /><rect x="-23" y="-18" width="8" height="36" rx="3" />
      <path d="M-7-9-13 1h5l-1 8 7-11h-5Z" stroke="none" />
    </g>
    <Tree x={79} y={56} scale={0.7} /><Tree x={56} y={79} />
    <Tree x={493} y={216} /><Tree x={514} y={192} scale={0.7} />
    <circle cx="383" cy="124" r="31" fill="#fef5e2" stroke="#ce831e" strokeDasharray="4 3" />
    <Tree x={383} y={124} />
    <path d="M308 142 353 107Q368 135 359 160Z" fill="#67beef" opacity=".4" />
    <path d="M330 125q10 12 5 27m4-34q12 17 7 37" stroke="#458ac5" strokeWidth="1.8" fill="none" />
    <Robot x={281} y={145} angle={-10} /><Robot x={423} y={197} angle={175} scale={0.61} paint="#94bcff" />
    {part && <g transform={`translate(${x} ${y})`}>
      <circle r="24" stroke="#0969da" strokeWidth="2" fill="#0969da" fillOpacity=".09" />
      <path d="M0-24v-12" stroke="#0969da" strokeWidth="2" />
      <circle cy="-41" r="14" fill="#0969da" stroke="#fff" strokeWidth="2" />
      <text y="-37" textAnchor="middle" fill="white" fontWeight="600" fontSize="12">{number}</text>
    </g>}
  </svg>;
}

// Conceptual map for the example, not a geographic basemap.
export function Field() {
  return <svg role="img" aria-label="球场示意图。乙在西区 C、D，甲在东区 A、B，中间通过桥相连。" viewBox="0 0 510 270" fill="none">
    <defs>
      <pattern id="weave" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
        <rect width="8" height="16" fill="#defbb5" opacity=".08" />
      </pattern>
      <pattern id="mesh" width="23" height="23" patternUnits="userSpaceOnUse">
        <path d="M23 0H0V23" stroke="#92ccc2" strokeWidth=".7" opacity=".2" />
      </pattern>
      <g id="fleet-car">
        <circle r="19" stroke="currentColor" opacity=".6" strokeDasharray="3 3"/><circle r="15" fill="#102e33" stroke="currentColor" />
        <rect x="-8" y="-6" width="16" height="12" fill="currentColor" rx="4"/>
        <rect x="-4" y="-4" width="6" height="8" fill="#153137" rx="1.5"/>
        <path d="M-5-9H5M-5 9H5" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round"/>
      </g>
    </defs>
    <rect width="510" height="270" fill="url(#mesh)" rx="16"/>
    <g stroke="#67b7aa" opacity=".21">
      {[0,1,2,3].map(i => <path key={i} transform={`translate(0 ${i*7})`} d="M0 57Q96-13 192 28T377 24T510 41 M0 200Q26 261 136 212T366 226T510 188"/>)}
    </g>
    <path d="M247 0Q209 63 244 112T230 208Q210 238 226 270H271Q259 233 282 206Q324 147 281 91T286 0" fill="#17475b" stroke="#42818a"/>
    <path d="M257 11Q230 62 261 99T260 200Q234 230 246 260" stroke="#61a5ae" opacity=".65" strokeDasharray="5 6"/>
    <path d="M181 124H351V147H181Z" stroke="#b8ab83" fill="#656b58"/><path d="M185 135H345" stroke="#e5d9ad" strokeWidth="2" strokeDasharray="7 6"/>
    <g stroke="#83c4e3" fill="#275369" strokeWidth="1.6">
      <path id="west-c" d="M25 91Q39 27 85 27H173Q201 27 206 66L212 106Q214 122 191 122H56Q19 122 25 91Z"/>
      <path id="west-d" d="M57 147H202Q224 147 216 174L198 224Q193 242 168 242H95Q58 242 37 198Q16 147 57 147Z"/>
    </g>
    <g stroke="#9edaad" fill="#2d6850" strokeWidth="1.6">
      <rect id="east-a" x="318" y="33" width="129" height="86" rx="6"/>
      <path id="east-b" d="M332 151H470Q493 151 487 174Q467 236 419 236H326Q308 236 312 210L318 165Q321 151 332 151Z"/>
    </g>
    <path d="M452 33H483V119H452Z" fill="#20566c" stroke="#5d9eab" strokeDasharray="4 3"/>
    {["west-c","west-d","east-a","east-b"].map(id=><use key={id} href={"#"+id} stroke="none" fill="url(#weave)" opacity=".25"/>)}
    <g strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="#99cde7" d="M67 55H173V71H55V87H182V103H71 M60 167H191V182H62V197H184V212H89"/>
      <path stroke="#b7ebb4" d="M334 49H429V66H334V83H429V101H334 M341 169H457V185H337V201H448V217H334"/>
    </g>
    {[[85,72,"C"],[89,190,"D"],[379,75,"A"],[385,193,"B"]].map(([x,y,id]) =>
      <g key={id} transform={`translate(${x} ${y})`}>
        <rect x="-34" y="-15" width="68" height="30" rx="7" fill="#0e242a" opacity=".96"/>
        <text x="0" y="5" fontWeight="700" fontSize="14" textAnchor="middle" fill="#e9f5e9">{id} · {x>250 ? 10 : 20} 分</text>
      </g>)}
    <use href="#fleet-car" x="183" y="135" color="#acdff6"/>
    <use href="#fleet-car" transform="translate(345 135) rotate(180)" color="#c4efb3"/>
    <g fontSize="13" fill="#c2ded6" fontWeight="600" textAnchor="middle">
      <text x="118" y="17">西区 · 乙车</text><text x="403" y="19">东区 · 甲车</text>
    </g>
  </svg>;
}

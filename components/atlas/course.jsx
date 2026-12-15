// An overhead course illustration, shared by the home link and atlas cover.
export function Course() {
  return <svg viewBox="0 0 660 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="courseFade"><stop stopColor="#142f32"/><stop offset=".35" stopColor="#142f32" stopOpacity="0"/></linearGradient>
      <pattern id="grass" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)">
        <rect width="36" height="36" fill="#38775c"/><rect width="18" height="36" fill="#428363"/>
      </pattern>
      <g id="tree"><ellipse cx="4" cy="5" rx="12" ry="10" fill="#0e3834"/>
        <circle r="11" fill="#255247" stroke="#6ba581" strokeWidth="1"/>
        <circle cx="-2" cy="-2" r="7.5" fill="#356d53"/><path d="M-6 1Q-6-5 1-6" fill="none" stroke="#95b66e" strokeWidth="1.5"/>
      </g>
      <g id="mower">
        <rect x="-12" y="-12" width="31" height="31" rx="9" fill="#10362d" opacity=".7"/>
        <rect x="-17" y="-12" width="34" height="10" rx="3" fill="#122b2c"/>
        <rect x="-17" y="2" width="34" height="10" rx="3" fill="#122b2c"/>
        <rect x="-13" y="-14" width="26" height="28" rx="6" fill="currentColor" stroke="#143934" strokeWidth="1.5"/>
        <rect x="-9" y="-6" width="18" height="13" rx="4" fill="#123833"/>
        <rect x="-5" y="-3" width="10" height="7" rx="2" fill="#447368"/>
        <path d="M-7-10H7" stroke="white" strokeWidth="2"/><circle cy="10" r="1.6" fill="#173a34"/>
      </g>
    </defs>
    <rect width="660" height="280" fill="#19443d"/>
    <path d="M0 60Q80 110 155 68T334 38T520 43Q602 2 660 36V280H0Z" fill="#245544"/>
    <g fill="none" stroke="#87b890" strokeWidth="1" opacity=".26">
      {Array.from({length: 8}, (_, i) => <path key={i} transform={`translate(0 ${i*11})`}
        d="M-20 2C140 94 130 -76 270 -40S400 50 495 7S584 -28 685 -8"/>)}
      {Array.from({length: 7}, (_, i) => <path key={i} transform={`translate(0 ${i*10})`}
        d="M-10 178Q120 140 166 209T320 229Q410 160 505 208T690 176"/>)}
    </g>
    <path d="M95 233C139 161 167 166 190 111C222 36 298 14 364 55C412 86 453 70 509 48C599 12 672 54 704 83L684 199C624 227 569 201 514 181C438 155 391 222 342 246C257 288 162 286 95 233Z"
      fill="url(#grass)" stroke="#285e46" strokeWidth="10"/>
    <path d="M113 266C177 251 173 191 236 197S307 279 378 229S442 129 531 166S598 209 679 186"
      fill="none" stroke="#e0d3a8" strokeWidth="9" opacity=".76"/>
    <path d="M112 266C177 251 173 191 236 197S307 279 378 229S442 129 531 166S598 209 679 186"
      fill="none" stroke="#fff2ca" strokeWidth="1.5" strokeDasharray="7 6" opacity=".9"/>
    <path d="M474 266C483 208 537 197 565 224C598 256 632 209 673 235V296H458Z" fill="#23596a" stroke="#61938a" strokeWidth="3"/>
    <path d="M483 275C501 219 533 211 560 236C595 268 629 225 687 250" fill="none" stroke="#6fabad" opacity=".65"/>
    <g fill="#c8b785" stroke="#e9d8ae" strokeWidth="2">
      <path d="M369 87C349 62 332 66 324 77C311 99 339 91 348 114C360 132 383 110 369 87Z"/>
      <path d="M572 141C595 138 606 114 630 120C645 125 639 147 623 144C600 141 592 161 576 157C567 155 565 147 572 141Z"/>
    </g>
    <ellipse cx="531" cy="94" rx="61" ry="38" transform="rotate(-15 531 94)" fill="#6eac6a" stroke="#9fc877" strokeWidth="2"/>
    <ellipse cx="539" cy="100" rx="11" ry="3.5" fill="#224736"/><path d="M539 100V42" stroke="#f8f1d9" strokeWidth="3"/>
    <path d="M540 42L571 50L540 62Z" fill="#ffb76f"/>
    {[[160,94,1.3],[188,74,.9],[194,47,1.2],[218,35,.8],[256,20,.7],[368,23,1.2],[391,34,.85],[416,46,1.1],[434,32,.65],[612,23,1.4],[642,32,.9],[615,176,.7],[651,170,1.1],[432,240,1.1],[415,268,1.4],[452,257,.75],[136,215,1],[119,225,.7],[172,265,1.25],[194,254,.8],[287,266,.8]].map(([x,y,s]) =>
      <use key={x} href="#tree" transform={`translate(${x} ${y}) scale(${s})`}/>)}
    <g fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="#d4ee8e" d="M180 177L239 84Q248 72 257 82L206 161Q197 174 212 179L268 94Q278 82 286 93L236 168Q227 182 245 183L298 104Q310 93 316 107L265 184"/>
      <path stroke="#a7e9ed" d="M304 207L354 144Q360 136 369 144L319 208Q311 219 324 225L408 113Q416 103 428 109L365 189Q357 200 372 201L440 113"/>
      <path stroke="#d6f1eb" strokeDasharray="3 7" strokeWidth="2" d="M440 113Q464 87 503 93"/>
    </g>
    <use href="#mower" transform="translate(265 184) rotate(213)" color="#e2ef96"/>
    <use href="#mower" transform="translate(440 113) rotate(36)" color="#ade8f1"/>
    <rect width="660" height="280" fill="url(#courseFade)"/>
  </svg>;
}

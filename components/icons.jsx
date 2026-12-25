const paths = {
  photo: "M3 4h18v16H3zM3 17l5-5 4 4 3-3 6 6M16 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
  table: "M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  panels: "M3 5h8l2 3h8v12H3zM16 4h5M3 11h18",
  folder: "M2.5 5.5A1.5 1.5 0 0 1 4 4h6l2.5 3H20a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5z",
  sidebar: "M4 3.5h16a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V5A1.5 1.5 0 0 1 4 3.5ZM9 4v16",
  list: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
  up: "M12 20V4m-6 6 6-6 6 6",
  lower: "M12 4v16m-6-6 6 6 6-6",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  restore: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
  trend: "m3 17 6-6 4 4 8-9m-6 0h6v6",
  like: "M3 10h4v11H3zM7 10l4-5 1-3a3 3 0 0 1 3 3l-1 4h5a2 2 0 0 1 2 2.5l-2 8A2 2 0 0 1 17 21H7",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  chart: "M3 3v18h18M8 16v-4m5 4V5m5 11V9",
  comment: "M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 6h10M7 13h6",
  issue: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 4v-.2",
  business: "M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm4 0V3h8v4M2 12c6 2 14 2 20 0m-10 1v2",
  engineering: "m7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18",
  foundations: "M1 9 12 4l11 5-11 5L1 9Zm5 3v5q6 5 12 0v-5m4-2v7",
  exploration: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0Zm-5-4.5-3 6-6 3 3-6z",
  upload: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
  plus: "M4 12h16M12 4v16",
  chain: "M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 1 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 1 0 7 7l1.7-1.7",
  file: "M5 3h9l5 5v13H5zM14 3v5h5M9 13h6m-6 4h5",
  book: "M12 6c-3-2.4-6-2.5-10-1v14c4-1.5 7-1.4 10 1 3-2.4 6-2.5 10-1V5c-4-1.5-7-1.4-10 1Zm0 0v14",
  layers: "m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  branch: "M8 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM8 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM5.5 8v8m13-8c0 6-9 3-13 8",
  satellite: "M4 8.5a11.5 11.5 0 0 0 11.5 11.5ZM7 16l-4 5h11M10 13l5-5m-1-2 3 3m-2-7a8 8 0 0 1 7 7",
  scan: "M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4m-1-4h20m-14-3 4-2 4 2m0 6-4 2-4-2",
  star: "m12 2 3 6.45 7 .95-5.15 4.98L18.15 21 12 17.75 5.85 21l1.3-6.62L2 9.4l7-.95L12 2Z",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  down: "m6 9 6 6 6-6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  open: "M14 4h6v6m0-6L10 14m1-9H4v15h15v-7",
  edit: "M12 4H4v16h16v-8M17 4l3 3M9 12 19 2l3 3-10 10-4 1 1-4Z",
  history: "M3 5v5h5m-5 0a9 9 0 1 1 1.5 7M12 7v6l3 2",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  check: "m4 12 5 5L20 6",
  clear: "M6 6l12 12M6 18 18 6",
  logout: "M11 4H4v16h7m-1-8h11m-5-5 5 5-5 5",
  archive: "M3 3h18v5H3V3ZM5 8v13h14V8m-9 5h4",
};

export function Icon({ name, size = 16, filled = false }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}

export function Mark({ size = 32 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" className="mark">
    <rect width="32" height="32" rx="8" fill="#1f2328" />
    <path d="M6.5 8.5q5-1.1 9.5 2.1 4.5-3.2 9.5-2.1V22q-5-1.1-9.5 2.1Q11.5 20.9 6.5 22zM16 10.6v13.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round"/>
  </svg>;
}

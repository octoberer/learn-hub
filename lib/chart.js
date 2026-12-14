const width = 1100;
const height = 600;

const islands = [
  { center: [239, 362], size: [131, 99], color: "#537475", detail: "#c6a977", seed: 23 },
  { center: [474, 265], size: [88, 87], color: "#527e83", detail: "#8dc6cc", seed: 41 },
  { center: [680, 372], size: [143, 115], color: "#637b6b", detail: "#a5bd8c", seed: 137 },
  { center: [844, 213], size: [99, 84], color: "#69738f", detail: "#c9b0cb", seed: 165 },
  { center: [1001, 128], size: [76, 62], color: "#877a61", detail: "#e6c17c", seed: 81 },
  { center: [98, 179], size: [34, 17], color: "#41636a", detail: "#8ba59a", seed: 41 },
  { center: [147, 149], size: [22, 12], color: "#41636a", detail: "#8ba59a", seed: 90 },
  { center: [381, 414], size: [32, 20], color: "#436c73", detail: "#98afa6", seed: 113 },
  { center: [458, 487], size: [47, 19], color: "#426970", detail: "#8ba59a", seed: 30 },
  { center: [576, 155], size: [43, 25], color: "#456771", detail: "#8ba59a", seed: 55 },
  { center: [898, 381], size: [40, 31], color: "#506675", detail: "#8ba59a", seed: 183 },
  { center: [1003, 316], size: [25, 15], color: "#456771", detail: "#8ba59a", seed: 43 },
  { center: [83, 448], size: [30, 17], color: "#43666a", detail: "#8ba59a", seed: 67 },
];

function randomFrom(seed) {
  let value = seed;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
}

function outline(island) {
  const random = randomFrom(island.seed);
  return Array.from({ length: 72 }, (_, i) => {
    const angle = (i / 72) * Math.PI * 2;
    const edge = .81 + .13 * Math.sin(angle * 3 + 1) + .11 * Math.sin(angle * 7) + random() * .16;
    return [
      island.center[0] + Math.cos(angle) * island.size[0] * edge,
      island.center[1] + Math.sin(angle) * island.size[1] * edge,
    ];
  });
}

function scaleInside(points, [cx, cy], fraction, offset = 0) {
  return points.map(([x, y]) => [
    cx + (x - cx) * fraction - offset,
    cy + (y - cy) * fraction - offset * .62,
  ]);
}

function drawIsland(ctx, island) {
  const points = outline(island);
  const random = randomFrom(island.seed * 3);
  ctx.save();
  for (const [scale, alpha] of [[1.27, .11], [1.16, .20], [1.07, .36]]) {
    trace(ctx, scaleInside(points, island.center, scale));
    ctx.strokeStyle = island.detail;
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  trace(ctx, points);
  ctx.shadowColor = "#0d1b25";
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = island.color;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = island.detail;
  ctx.lineWidth = 1.35;
  ctx.stroke();
  ctx.clip();
  for (let index = 1; index <= 9; index += 1) {
    const scale = 1 - index * .09;
    trace(ctx, scaleInside(points, island.center, scale, index * 2));
    ctx.globalAlpha = .34 - index * .025;
    ctx.stroke();
    ctx.globalAlpha = .085;
    ctx.fillStyle = "#243a43";
    ctx.fill();
  }
  ctx.globalAlpha = .22;
  for (let index = 0; index < island.size[0] * 4; index += 1) {
    const x = island.center[0] + (random() - .5) * island.size[0] * 2;
    const y = island.center[1] + (random() - .5) * island.size[1] * 2;
    ctx.fillStyle = random() > .52 ? island.detail : "#13242c";
    ctx.fillRect(x, y, 1.5, .8);
  }
  ctx.restore();
}

export function drawMap(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = width * 2;
  canvas.height = height * 2;
  ctx.scale(2, 2);
  const ocean = ctx.createLinearGradient(0, 0, width * .8, height);
  ocean.addColorStop(0, "#152831");
  ocean.addColorStop(.55, "#294b56");
  ocean.addColorStop(1, "#142830");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#e2e5c2";
  ctx.globalAlpha = .084;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 30; x < width; x += 40) {
    ctx.moveTo(x, 25);
    ctx.lineTo(x, height - 25);
  }
  for (let y = 25; y < height; y += 40) {
    ctx.moveTo(30, y);
    ctx.lineTo(width - 30, y);
  }
  ctx.stroke();

  const random = randomFrom(614);
  ctx.globalAlpha = .19;
  ctx.strokeStyle = "#b8d3ce";
  ctx.lineWidth = .65;
  for (let index = 0; index < 1050; index += 1) {
    const x = random() * width;
    const y = random() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - 1.9, x + 7 + random() * 7, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const island of islands) drawIsland(ctx, island);

  ctx.strokeStyle = "#e9d7ae";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.moveTo(242, 360);
  ctx.bezierCurveTo(332, 358, 393, 247, 473, 264);
  ctx.bezierCurveTo(542, 268, 605, 377, 682, 372);
  ctx.bezierCurveTo(776, 360, 745, 228, 836, 222);
  ctx.bezierCurveTo(946, 219, 950, 153, 1001, 126);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "#dec598";
  ctx.globalAlpha = .35;
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 12, width - 24, height - 24);
}

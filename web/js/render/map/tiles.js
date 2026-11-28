// Hex tiles of the static map: the filled tiles, the grid lines and the lens band edge, plus the
// hex outline path the overlays use.

// Visible cells, row by row.
export function visibleCells(grid, { r0, r1, c0, c1 }) {
  const cells = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      cells.push(r * grid.cols + c);
    }
  }
  return cells;
}

// Fill the water tiles (water = true) or the land tiles in the lens / terrain colour. Corners are
// grown by ~0.7px so neighbouring fills overlap (no seams).
export function drawTiles(ctx, w, cells, s, water) {
  const { grid } = w;
  const R = grid.R;
  const grow = (R + 0.7 / s) / R;
  const K = grid.corners.map(([x, y]) => [x * grow, y * grow]);
  for (const i of cells) {
    if (!w.water[i] !== !water) {
      continue;
    }
    const x = grid.cx(i), y = grid.cy(i);
    ctx.beginPath();
    ctx.moveTo(x + K[0][0], y + K[0][1]);
    for (let k = 1; k < 6; k++) {
      ctx.lineTo(x + K[k][0], y + K[k][1]);
    }
    ctx.fillStyle = w.colors[i];
    ctx.fill();
  }
}

export function drawGridLines(ctx, w, cells, s, Rpx) {
  const { grid } = w;
  ctx.beginPath();
  for (const i of cells) {
    if (w.water[i]) {
      continue; // open water and lakes read as one surface, without the grid
    }
    const x = grid.cx(i), y = grid.cy(i);
    // Each cell draws its NE, E-side and SE edges (corners 5→0→1→2); together they cover every
    // edge once.
    ctx.moveTo(x + grid.corners[5][0], y + grid.corners[5][1]);
    for (const k of [0, 1, 2]) {
      ctx.lineTo(x + grid.corners[k][0], y + grid.corners[k][1]);
    }
  }
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  ctx.strokeStyle = `rgba(0,0,0,${Math.min(0.14, (Rpx - 11) * 0.012)})`;
  ctx.lineWidth = 1 / s;
  ctx.stroke();
}

// A thin bright line where in-band cells meet dimmed Canadian cells, so the selected range
// reads as a region.
export function drawBandEdge(ctx, w, r0, r1, c0, c1, s) {
  const { grid, dim } = w;
  const owner = w.raw.owner;
  ctx.beginPath();
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * grid.cols + c;
      if (owner[i] < 0 || dim[i]) {
        continue;
      }
      const x = grid.cx(i), y = grid.cy(i);
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbour(i, d);
        if (j < 0 || owner[j] < 0 || !dim[j]) {
          continue;
        }
        const [ax, ay] = grid.corners[d], [bx, by] = grid.corners[(d + 1) % 6];
        ctx.moveTo(x + ax, y + ay);
        ctx.lineTo(x + bx, y + by);
      }
    }
  }
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(10,8,4,.55)";
  ctx.lineWidth = 3 / s;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,236,170,.85)";
  ctx.lineWidth = 1.3 / s;
  ctx.stroke();
}

export function hexPath(ctx, grid, i, f = 1) {
  const x = grid.cx(i), y = grid.cy(i);
  ctx.beginPath();
  ctx.moveTo(x + grid.corners[0][0] * f, y + grid.corners[0][1] * f);
  for (let k = 1; k < 6; k++) {
    ctx.lineTo(x + grid.corners[k][0] * f, y + grid.corners[k][1] * f);
  }
  ctx.closePath();
}

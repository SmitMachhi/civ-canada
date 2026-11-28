// Shapes the City View's map layer draws with: the footprint's outline and fill (world space), and
// rounded boxes, screen hexes and the Encampment's tent (screen space).
export const SANS = "-apple-system, 'Segoe UI', system-ui, sans-serif";
export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

export const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h
  && b.y < a.y + a.h;

export function edgePath(grid, mask) {
  const p = new Path2D();
  const C = grid.corners;
  for (const i of mask) {
    const x = grid.cx(i), y = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && mask.has(j)) {
        continue;
      }
      p.moveTo(x + C[d][0], y + C[d][1]);
      p.lineTo(x + C[(d + 1) % 6][0], y + C[(d + 1) % 6][1]);
    }
  }
  return p;
}

export function fillPath(grid, mask) {
  const p = new Path2D();
  const C = grid.corners;
  for (const i of mask) {
    const x = grid.cx(i), y = grid.cy(i);
    p.moveTo(x + C[0][0], y + C[0][1]);
    for (let k = 1; k < 6; k++) {
      p.lineTo(x + C[k][0], y + C[k][1]);
    }
    p.closePath();
  }
  return p;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function hexScreen(ctx, sx, sy, r) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * Math.PI) / 180;
    const x = sx + r * Math.cos(a), y = sy + r * Math.sin(a);
    if (k) {
      ctx.lineTo(x, y);
    } else {
      ctx.moveTo(x, y);
    }
  }
  ctx.closePath();
}

// A district without an icon in the set (the Encampment): a small tent on a disc in its colour.
export function tentMark(ctx, x, y, r) {
  const k = r * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y - k);
  ctx.lineTo(x + k * 0.95, y + k * 0.7);
  ctx.lineTo(x - k * 0.95, y + k * 0.7);
  ctx.closePath();
  ctx.fillStyle = "#f3e6c4";
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.strokeStyle = "#120d06";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - k * 0.1);
  ctx.lineTo(x + k * 0.32, y + k * 0.7);
  ctx.lineTo(x - k * 0.32, y + k * 0.7);
  ctx.closePath();
  ctx.fillStyle = "#3a2a1a";
  ctx.fill();
}

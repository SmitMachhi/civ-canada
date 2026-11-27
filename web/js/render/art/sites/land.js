// Restricted and protected land: hex areas with their outer boundary, hatched or washed.
import { makePattern } from "../sprites.js";

/**
 * A set of hexes as a fill path and its outer boundary (edges whose neighbour is outside the set),
 * world km.
 */
export function prepareCellSet(w, cells) {
  const { grid } = w;
  const set = new Set(cells);
  const path = new Path2D(), edges = new Path2D();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const C = grid.corners;
  for (const i of set) {
    const x = grid.cx(i), y = grid.cy(i);
    path.moveTo(x + C[0][0], y + C[0][1]);
    for (let k = 1; k < 6; k++) {
      path.lineTo(x + C[k][0], y + C[k][1]);
    }
    path.closePath();
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && set.has(j)) {
        continue;
      }
      // edge d runs from corner d to corner d+1
      edges.moveTo(x + C[d][0], y + C[d][1]);
      edges.lineTo(x + C[(d + 1) % 6][0], y + C[(d + 1) % 6][1]);
    }
    x0 = Math.min(x0, x - grid.R); y0 = Math.min(y0, y - grid.R);
    x1 = Math.max(x1, x + grid.R); y1 = Math.max(y1, y + grid.R);
  }
  return { path, edges, bbox: [x0, y0, x1, y1], cells: set };
}

const inView = (b, vp, pad) => !(b[2] < vp.x0 - pad || b[0] > vp.x1 + pad || b[3] < vp.y0 - pad
    || b[1] > vp.y1 + pad);

function hatchPattern(ctx, dpr, s) {
  const p = makePattern(ctx, "site:hatch", 10, dpr, (g, n) => {
    g.strokeStyle = "rgba(120,30,20,.55)";
    g.lineWidth = 1.6;
    g.lineCap = "butt";
    for (const o of [-n, 0, n]) {
      g.beginPath();
      g.moveTo(o, n); g.lineTo(o + n, 0);
      g.stroke();
    }
  });
  // the tile is in css px; the context is in km: scale the pattern so the hatching stays 10 css px
  // apart
  try {
    p.setTransform(new DOMMatrix().scale(1 / s));
  } catch {
    /* old browsers: hatching scales with the map */
  }
  return p;
}

/**
 * Restricted ground: diagonal red-brown hatching over the hexes of each range, a faint wash and a
 * dashed boundary (world transform). sets: from prepareCellSet.
 */
export function drawRestricted(ctx, sets, vp, o) {
  const s = vp.s;
  const pad = 2 * (o.Rpx / s);
  const vis = sets.filter((st) => inView(st.bbox, vp, pad));
  if (!vis.length) {
    return;
  }
  ctx.fillStyle = "rgba(150,60,40,.12)";
  for (const st of vis) {
    ctx.fill(st.path);
  }
  if (o.Rpx >= 5) {
    ctx.fillStyle = hatchPattern(ctx, vp.dpr, s);
    for (const st of vis) {
      ctx.fill(st.path);
    }
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(40,10,6,.45)";
  ctx.lineWidth = Math.max(1.6, Math.min(3.4, o.Rpx * 0.1)) / s;
  for (const st of vis) {
    ctx.stroke(st.edges);
  }
  ctx.strokeStyle = "rgba(214,92,62,.9)";
  ctx.lineWidth = Math.max(1, Math.min(2.2, o.Rpx * 0.06)) / s;
  ctx.setLineDash([5 / s, 3.5 / s]);
  for (const st of vis) {
    ctx.stroke(st.edges);
  }
  ctx.setLineDash([]);
}

/** Protected land (big national parks): a soft green wash and a dotted pale-green boundary. */
export function drawProtected(ctx, sets, vp, o) {
  const s = vp.s;
  const pad = 2 * (o.Rpx / s);
  const vis = sets.filter((st) => inView(st.bbox, vp, pad));
  if (!vis.length) {
    return;
  }
  ctx.fillStyle = "rgba(90,170,90,.14)";
  for (const st of vis) {
    ctx.fill(st.path);
  }
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(10,40,10,.35)";
  ctx.lineWidth = Math.max(1.4, Math.min(3, o.Rpx * 0.09)) / s;
  for (const st of vis) {
    ctx.stroke(st.edges);
  }
  ctx.strokeStyle = "rgba(170,230,150,.9)";
  ctx.lineWidth = Math.max(1, Math.min(2.2, o.Rpx * 0.06)) / s;
  ctx.setLineDash([0.1 / s, 4 / s]);
  ctx.lineWidth = Math.max(1.8, Math.min(3.2, o.Rpx * 0.08)) / s;
  for (const st of vis) {
    ctx.stroke(st.edges);
  }
  ctx.setLineDash([]);
}

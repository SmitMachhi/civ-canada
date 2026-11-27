// Shore geometry (cached per world). Every water/land boundary of the hex grid, chained into closed
// loops. Cells beyond the grid count as water, so every loop closes, and at every hex corner
// exactly 0 or 2 boundary edges meet, so the chaining is unambiguous. Each loop runs with the water
// on its RIGHT (corners go clockwise on screen around a water cell). The smoothed shoreline is the
// polygon through the edge MIDPOINTS (a hex zigzag becomes a straight line), rounded by Chaikin
// corner cutting; it stays within ~0.3 R of the hex boundary. The smoothed water region is the
// even-odd fill of a rectangle around the whole grid plus every loop (each loop flips water ↔
// land).
import { WATER_LAKE } from "./ids.js";

const CHAIKIN_ITERS = 3;
const CHUNK = 48; // smoothed points per stroke chunk (for culling to the view)
// point attributes: lake shore; grid-edge (not a real shore, never stroked)
export const A_LAKE = 1, A_VIRTUAL = 2;

const geomCache = new WeakMap();
export function shoreGeom(w) {
  let G = geomCache.get(w);
  if (G && G.water === w.water) return G;
  const R = w.grid.R;
  const E = shoreEdges(w);
  const { loops, chunks } = chainLoops(E);
  // The smoothed water region (even-odd): a rectangle well beyond the grid plus every loop. Adding
  // the rectangle a second time flips the parity, which gives the smoothed land region.
  const pad = 6 * R;
  const { xMin, yMin, xMax, yMax } = E;
  const rect = [xMin - pad, yMin - pad, xMax - xMin + 2 * pad, yMax - yMin + 2 * pad];
  const waterRegion = new Path2D();
  waterRegion.rect(...rect);
  for (const L of loops) {
    waterRegion.moveTo(L.x[0], L.y[0]);
    for (let k = 1; k < L.x.length; k++) waterRegion.lineTo(L.x[k], L.y[k]);
    waterRegion.closePath();
  }
  const landRegion = new Path2D(waterRegion);
  landRegion.rect(...rect);
  G = { water: w.water, wMask: E.wMask, lMask: E.lMask, loops, chunks, waterRegion, landRegion };
  geomCache.set(w, G);
  return G;
}

/** Every boundary edge (water on its right), the shore masks of the cells and the grid's extent. */
function shoreEdges(w) {
  const { grid, water } = w;
  const n = grid.size, K = grid.corners;
  const wMask = new Uint8Array(n); // water cell: bit d = land neighbour in direction d
  const lMask = new Uint8Array(n); // land cell: bit d = water neighbour in direction d
  const ex0 = [], ey0 = [], ex1 = [], ey1 = [], eAttr = [];
  const out = new Map(); // vertex key → the edge leaving it
  const key = (x, y) => `${Math.round(x * 16)},${Math.round(y * 16)}`;
  const addEdge = (ax, ay, bx, by, attr) => {
    out.set(key(ax, ay), ex0.length);
    ex0.push(ax);
    ey0.push(ay);
    ex1.push(bx);
    ey1.push(by);
    eAttr.push(attr);
  };
  let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = grid.cx(i), y = grid.cy(i);
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      const a = K[d], b = K[(d + 1) % 6];
      if (water[i]) {
        if (j < 0 || water[j]) continue;
        wMask[i] |= 1 << d;
        addEdge(x + a[0], y + a[1], x + b[0], y + b[1], water[i] === WATER_LAKE ? A_LAKE : 0);
      } else if (j < 0) {
        // reversed: the (virtual) water is outside
        addEdge(x + b[0], y + b[1], x + a[0], y + a[1], A_VIRTUAL);
      } else if (water[j]) {
        lMask[i] |= 1 << d;
      }
    }
  }
  return { ex0, ey0, ex1, ey1, eAttr, out, key, wMask, lMask, xMin, yMin, xMax, yMax };
}

/** Chain the edges into loops, smooth each, and cut it into chunks for culling. */
function chainLoops({ ex0, ey0, ex1, ey1, eAttr, out, key }) {
  const loops = [], chunks = [];
  const used = new Uint8Array(ex0.length);
  for (let e0 = 0; e0 < ex0.length; e0++) {
    if (used[e0]) continue;
    const es = [];
    for (let e = e0; e != null && !used[e]; e = out.get(key(ex1[e], ey1[e]))) {
      used[e] = 1;
      es.push(e);
    }
    if (es.length < 3) continue;
    const xs = es.map((e) => (ex0[e] + ex1[e]) / 2), ys = es.map((e) => (ey0[e] + ey1[e]) / 2);
    const L = smoothLoop(xs, ys, es.map((e) => eAttr[e]));
    loops.push(L);
    // Chunks: runs of one attribute, at most CHUNK points, each sharing its last point with the
    // next.
    const m = L.x.length, at = L.at;
    let s = 0;
    for (let k = 1; k <= m; k++) {
      if (k < m && at[k] === at[s] && k - s < CHUNK) continue;
      const ix = [];
      for (let q = s; q <= k; q++) ix.push(q % m);
      const bbox = bboxOf(ix.map((q) => L.x[q]), ix.map((q) => L.y[q]), 0, ix.length);
      chunks.push({ L, ix, attr: at[s], bbox });
      s = k;
    }
  }
  return { loops, chunks };
}

/** Chaikin corner cutting of a closed polygon, with water-side unit normals at every point. */
function smoothLoop(xs, ys, at) {
  for (let it = 0; it < CHAIKIN_ITERS; it++) {
    const m = xs.length;
    const nx = new Array(2 * m), ny = new Array(2 * m), na = new Array(2 * m);
    for (let k = 0; k < m; k++) {
      const k1 = (k + 1) % m;
      nx[2 * k] = 0.75 * xs[k] + 0.25 * xs[k1];
      ny[2 * k] = 0.75 * ys[k] + 0.25 * ys[k1];
      nx[2 * k + 1] = 0.25 * xs[k] + 0.75 * xs[k1];
      ny[2 * k + 1] = 0.25 * ys[k] + 0.75 * ys[k1];
      na[2 * k] = at[k];
      na[2 * k + 1] = at[k1];
    }
    xs = nx;
    ys = ny;
    at = na;
  }
  const m = xs.length;
  const L = {
    x: Float64Array.from(xs), y: Float64Array.from(ys), at: Uint8Array.from(at),
    nx: new Float64Array(m), ny: new Float64Array(m), bbox: bboxOf(xs, ys, 0, m),
  };
  // Water-side unit normals: right of the direction of travel, (-ty, tx) with y down.
  for (let k = 0; k < m; k++) {
    const a = (k + m - 1) % m, b = (k + 1) % m;
    const tx = L.x[b] - L.x[a], ty = L.y[b] - L.y[a];
    const tl = Math.hypot(tx, ty) || 1;
    L.nx[k] = -ty / tl;
    L.ny[k] = tx / tl;
  }
  return L;
}

function bboxOf(xs, ys, a, b) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = a; k < b; k++) {
    if (xs[k] < x0) x0 = xs[k];
    if (xs[k] > x1) x1 = xs[k];
    if (ys[k] < y0) y0 = ys[k];
    if (ys[k] > y1) y1 = ys[k];
  }
  return [x0, y0, x1, y1];
}

export const outside = (bb, view, pad) => bb[2] < view[0] - pad || bb[0] > view[2] + pad
  || bb[3] < view[1] - pad || bb[1] > view[3] + pad;

/** Add a chunk's points to path P, pushed `off` km toward the water. */
export function traceChunk(P, c, off = 0) {
  const { L, ix } = c;
  for (let k = 0; k < ix.length; k++) {
    const q = ix[k];
    const x = L.x[q] + L.nx[q] * off, y = L.y[q] + L.ny[q] * off;
    if (k) P.lineTo(x, y);
    else P.moveTo(x, y);
  }
}

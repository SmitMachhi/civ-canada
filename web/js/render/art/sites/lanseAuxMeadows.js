// L'Anse aux Meadows: the rebuilt Norse settlement at the tip of Newfoundland. Three shapes: low
// sod-walled longhouses under turf roofs, green like the treeless meadow they stand on; the cold
// grey-blue sea with a Norse boat drawn up on the shingle; a wattle fence round the yard.
import { plinthIso } from "./landmarkParts.js";
import { TAU, fillInk, ink, poly } from "./paint.js";

const RX = 0.96, RY = 0.33, CY = 0.36; // the plinth top inside its rim
const MEADOW = "#b3bf74", TURF = "#5f8c3e", TURF_DIM = "#41672c", SOD = "#9a8553";
const SOD_DIM = "#6c5b38", SEA = "#5c88a4", SHINGLE = "#d3cbb0", WOOD = "#93623a";
const SHORE_V = 0.32, BEACH = 0.13; // the sea lies beyond ground v = SHORE_V, the shingle before

/** Ground point (u, v) raised h, in unit screen coordinates. */
function at(u, v, h = 0) {
  const [x, y] = plinthIso(u, v);
  return [x, y - h];
}

export function paintLanseAuxMeadows(g, upx) {
  ground(g, upx);
  turfHouse(g, upx, { u: 0.5, v: -0.52, a: 0.13, b: 0.2, wh: 0.08, rh: 0.13, door: 0.5 });
  turfHouse(g, upx, { u: -0.12, v: -0.2, a: 0.46, b: 0.19, wh: 0.1, rh: 0.17, door: 0.36 });
  fence(g, upx, [[0.8, -0.22], [0.8, 0.15], [0.25, 0.15]]);
  boat(g, upx, -0.42, 0.3);
}

/** The meadow, the strip of shingle and the sea across the front left, inside the rim. */
function ground(g, upx) {
  g.save();
  g.beginPath();
  g.ellipse(0, CY, RX, RY, 0, 0, TAU);
  g.clip();
  g.fillStyle = MEADOW;
  g.fillRect(-1, 0, 2, 1);
  // the worn path from the longhouse door down to the beach
  g.beginPath();
  g.moveTo(...at(-0.25, -0.01));
  g.quadraticCurveTo(...at(-0.3, 0.1), ...at(-0.2, 0.2));
  g.lineWidth = 0.05;
  g.strokeStyle = "#cdbf8e";
  g.stroke();
  for (const [v, fill] of [[SHORE_V - BEACH, SHINGLE], [SHORE_V, SEA]]) {
    poly(g, [...at(-1.5, v), ...at(1.5, v), -1.3, 1.1]);
    g.fillStyle = fill;
    g.fill();
  }
  g.beginPath();
  g.moveTo(...at(-1.5, SHORE_V));
  g.lineTo(...at(1.5, SHORE_V));
  for (const [x, y] of [[-0.42, 0.52], [-0.1, 0.62], [-0.72, 0.4]]) {
    g.moveTo(x - 0.1, y);
    g.quadraticCurveTo(x - 0.05, y - 0.04, x, y);
    g.quadraticCurveTo(x + 0.05, y + 0.04, x + 0.1, y);
  }
  ink(g, upx, 1, "rgba(236,244,246,.8)");
  g.restore();
}

/**
 * A sod house on the footprint centred at ground (u, v) with half sizes a, b: walls wh high, a
 * hipped turf roof rising rh along the longer side, a dark doorway at `door` along the wall that
 * faces the sea.
 */
function turfHouse(g, upx, { u, v, a, b, wh, rh, door }) {
  const c = (su, sv, h, e = 0) => at(u + su * (a + e), v + sv * (b + e), h);
  const W = c(-1, 1, 0), S = c(1, 1, 0), E = c(1, -1, 0);
  poly(g, [...W, ...S, ...c(1, 1, wh), ...c(-1, 1, wh)]);
  fillInk(g, upx, SOD, 0.9);
  poly(g, [...S, ...E, ...c(1, -1, wh), ...c(1, 1, wh)]);
  fillInk(g, upx, SOD_DIM, 0.9);
  // the courses of stacked sod
  g.beginPath();
  g.moveTo(...c(-1, 1, wh * 0.45));
  g.lineTo(...c(1, 1, wh * 0.45));
  g.lineTo(...c(1, -1, wh * 0.45));
  ink(g, upx, 0.7, "rgba(60,44,18,.5)");
  const on = (f, h) => [W[0] + (S[0] - W[0]) * f, W[1] + (S[1] - W[1]) * f - h];
  const dw = 0.045 / Math.hypot(S[0] - W[0], S[1] - W[1]);
  poly(g, [...on(door - dw, 0), ...on(door + dw, 0), ...on(door + dw, wh * 0.95),
    ...on(door - dw, wh * 0.95)]);
  g.fillStyle = "#2a1c10";
  g.fill();
  ink(g, upx, 1.3, "#6e4f2a");
  turfRoof(g, upx, c, { u, v, a, b, top: wh + rh, eave: wh - 0.02 });
}

/** One roof slope: the eave from P0 to P1, then bowed edges (to Q, bulging by dx, dy) round. */
function slope(g, upx, P0, P1, edges, fill) {
  g.beginPath();
  g.moveTo(...P0);
  g.lineTo(...P1);
  let P = P1;
  for (const [Q, dx, dy] of edges) {
    g.quadraticCurveTo((P[0] + Q[0]) / 2 + dx, (P[1] + Q[1]) / 2 + dy, Q[0], Q[1]);
    P = Q;
  }
  fillInk(g, upx, fill, 1);
}

/** The turf roof, rounded like a mound: the lit slope on the left, the shaded one on the right. */
function turfRoof(g, upx, c, { u, v, a, b, top, eave }) {
  const e = 0.04, long = a >= b, k = Math.min(a, b) * 0.8;
  const Wt = c(-1, 1, eave, e), St = c(1, 1, eave, e), Et = c(1, -1, eave, e);
  const A = long ? at(u - a + k, v, top) : at(u, v - b + k, top);
  const B = long ? at(u + a - k, v, top) : at(u, v + b - k, top);
  const hip = [B, 0.02, -0.05], ridge = (Q) => [Q, 0, -0.03];
  slope(g, upx, Wt, St, long ? [hip, ridge(A), [Wt, -0.03, -0.05]] : [hip, [Wt, -0.03, -0.05]],
    TURF);
  slope(g, upx, St, Et, long ? [[B, 0.03, -0.05], [St, 0.02, -0.05]]
    : [[A, 0.03, -0.05], ridge(B), [St, 0.02, -0.05]], TURF_DIM);
  // tufts of grass on the lit slope
  g.beginPath();
  for (let i = 1; i < (long ? 6 : 2); i++) {
    const f = i / (long ? 6 : 2), t = i % 2 ? 0.35 : 0.6, R = long ? A : B;
    const x = Wt[0] + (St[0] - Wt[0]) * f, y = Wt[1] + (St[1] - Wt[1]) * f;
    const rx = R[0] + (B[0] - R[0]) * f, ry = R[1] + (B[1] - R[1]) * f;
    const px = x + (rx - x) * t, py = y + (ry - y) * t;
    g.moveTo(px - 0.018, py - 0.03);
    g.lineTo(px, py);
    g.lineTo(px + 0.018, py - 0.03);
  }
  ink(g, upx, 0.8, "#3a5a26");
}

/** A wattle fence along the ground points: woven panels between taller stakes. */
function fence(g, upx, pts) {
  const h = 0.07;
  for (let k = 1; k < pts.length; k++) {
    const P = at(...pts[k - 1]), Q = at(...pts[k]);
    poly(g, [...P, ...Q, Q[0], Q[1] - h, P[0], P[1] - h]);
    fillInk(g, upx, k % 2 ? "#9c7f50" : "#bd9f6e", 0.8);
    const n = Math.round(Math.hypot(Q[0] - P[0], Q[1] - P[1]) / 0.075);
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const x = P[0] + (Q[0] - P[0]) * i / n, y = P[1] + (Q[1] - P[1]) * i / n;
      g.moveTo(x, y);
      g.lineTo(x, y - h - 0.025);
    }
    ink(g, upx, 0.9, "#4a3620");
  }
}

/**
 * A Norse boat hauled up on the shingle at ground (u, v), lying along the shore: a long shallow
 * hull with high pointed stems, and a square sail striped red on its mast.
 */
function boat(g, upx, u, v) {
  const [cx, cy] = at(u, v), L = 0.32;
  const P = (l, z) => [cx + l * 0.69, cy + l * 0.24 - z];
  g.beginPath();
  g.moveTo(...P(0, 0.05));
  g.lineTo(...P(0, 0.52));
  ink(g, upx, 1.2, "#4a3620");
  const sail = (l0, l1) => poly(g, [...P(l0, 0.47), ...P(l1, 0.47), ...P(l1, 0.2), ...P(l0, 0.2)]);
  sail(-L * 0.5, L * 0.5);
  g.fillStyle = "#efe6cc";
  g.fill();
  for (const l of [-0.3, 0.1]) {
    sail(L * l, L * (l + 0.2));
    g.fillStyle = "#b8402e";
    g.fill();
  }
  sail(-L * 0.5, L * 0.5);
  ink(g, upx, 0.9);
  g.beginPath();
  g.moveTo(...P(-L, 0.2));
  g.bezierCurveTo(...P(-L * 0.75, 0.03), ...P(L * 0.75, 0.03), ...P(L, 0.22));
  g.bezierCurveTo(...P(L * 0.85, -0.06), ...P(-L * 0.85, -0.06), ...P(-L, 0.2));
  fillInk(g, upx, WOOD, 1);
  g.beginPath();
  g.moveTo(...P(-L * 0.85, 0.1));
  g.bezierCurveTo(...P(-L * 0.5, 0.0), ...P(L * 0.5, 0.0), ...P(L * 0.85, 0.12));
  ink(g, upx, 0.7, "rgba(50,30,12,.6)");
}

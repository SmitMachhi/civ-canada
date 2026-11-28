// Niagara Falls: the Horseshoe. A rock table stands on the back of the plinth with the green
// river on top; the river bends over a horseshoe brink cut into the table's front corner and
// falls as a white curtain into the plunge pool, where mist rises and a tour boat rides.
import { plinthIso } from "./landmarkParts.js";
import { TAU, fillInk, ink, poly, roundTree } from "./paint.js";

// The table: ground square u, v in -A..B, H high. The brink is a parabola on screen, XA wide
// each way and D deep, ending on the table's two front edges.
const A = 0.78, B = 0.46, H = 0.46, XA = 0.54, D = 0.24;
const ROCK = "#9a8f7a", SHALE = "#6f6556", RIVER = "#3f9d8b", POOL = "#2f7f8c";
const WHITE = "#f7fbfa", FOAM = "rgba(240,252,248,.85)";

const at = (u, v, z = 0) => {
  const [x, y] = plinthIso(u, v);
  return [x, y - z];
};

/** Screen y of the table's front edge (at height z) under screen x. */
const edgeY = (x, z) => at(B - Math.abs(x) / 0.69, B, z)[1];

/** Screen y of the brink (z = H) or of the curtain lower down (to z = 0) at screen x. */
const lipY = (x, z) => edgeY(XA, z) - D * (1 - (x / XA) ** 2);

/** The brink's curve at height z from x0 to x1, as a flat list of points. */
function curve(x0, x1, z) {
  const pts = [];
  for (let k = 0; k <= 18; k++) {
    const x = x0 + ((x1 - x0) * k) / 18;
    pts.push(x, lipY(x, z));
  }
  return pts;
}

/** An open path through a flat list of points. */
function path(g, pts) {
  g.beginPath();
  for (let k = 0; k < pts.length; k += 2) {
    g.lineTo(pts[k], pts[k + 1]);
  }
}

/** Short wave marks: [x, y, half width] each. */
function waves(g, upx, marks) {
  g.beginPath();
  for (const [x, y, w] of marks) {
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - w * 0.3, x + w, y);
  }
  g.strokeStyle = FOAM;
  g.lineWidth = Math.max(0.9 / upx, 0.022);
  g.stroke();
}

export function paintNiagaraFalls(g, upx) {
  pool(g, upx);
  walls(g, upx);
  river(g, upx);
  curtain(g, upx);
  banks(g, upx);
  mist(g, upx);
  boat(g, upx);
}

/** The plunge pool and the lower river over the front of the plinth top. */
function pool(g, upx) {
  g.save();
  g.beginPath();
  g.ellipse(0, 0.36, 0.955, 0.325, 0, 0, TAU);
  g.clip();
  g.fillStyle = POOL;
  g.fillRect(-1, at(-A, B)[1] - 0.03, 2, 1);
  waves(g, upx, [[-0.52, 0.52, 0.12], [0.56, 0.5, 0.11], [0.08, 0.64, 0.13],
    [-0.24, 0.6, 0.09]]);
  g.restore();
}

/** The gorge walls either side of the horseshoe: pale caprock over dark shale, fallen rock. */
function walls(g, upx) {
  for (const s of [-1, 1]) {
    const [cx, cy] = s < 0 ? at(-A, B) : at(B, -A);
    const face = (z) => poly(g, [cx, cy, cx, cy - z, s * XA, edgeY(XA, z), s * XA, edgeY(XA, 0)]);
    face(H);
    g.fillStyle = s < 0 ? ROCK : "#7d7362";
    g.fill();
    face(H * 0.55);
    g.fillStyle = s < 0 ? SHALE : "#544c40";
    g.fill();
    face(H);
    ink(g, upx, 1);
    const x1 = s * (XA + 0.03), y1 = edgeY(XA, 0) + 0.04;
    const mx = (cx + x1) / 2, my = (cy + y1) / 2;
    poly(g, [cx + s * 0.03, cy + 0.03, cx - s * 0.02, cy - 0.07, cx - s * 0.09, cy - 0.04,
      mx + s * 0.03, my - 0.09, mx - s * 0.05, my - 0.05, x1 + s * 0.05, y1 - 0.08, x1, y1]);
    fillInk(g, upx, s < 0 ? "#877c68" : "#62594b", 0.8);
  }
}

/** The river on the table's top, running to the brink, with white water above it. */
function river(g, upx) {
  const back = [...at(-A, B, H), ...at(-A, -A, H), ...at(B, -A, H)];
  poly(g, [...back, ...curve(XA, -XA, H)]);
  g.fillStyle = RIVER;
  g.fill();
  // no ink along the brink: the water runs on over it
  path(g, [-XA, lipY(-XA, H), ...back, XA, lipY(XA, H)]);
  ink(g, upx, 1);
  const y = (x, dy) => lipY(Math.max(-XA, Math.min(XA, x)), H) + dy;
  waves(g, upx, [[0, y(0, -0.06), 0.12], [-0.32, y(-0.32, -0.07), 0.1],
    [0.32, y(0.32, -0.07), 0.1], [-0.14, y(-0.14, -0.13), 0.07], [0.15, y(0.15, -0.13), 0.07],
    [-0.5, y(-0.5, -0.1), 0.06], [0.52, y(0.52, -0.09), 0.06]]);
}

/**
 * The falling water inside the horseshoe: the river's green bends over the brink, pales and
 * turns white, streaked from top to bottom.
 */
function curtain(g, upx) {
  for (const [z0, z1, fill] of [[H, 0, WHITE], [H, H * 0.88, "#66bba6"],
    [H * 0.88, H * 0.7, "#b4e2d4"]]) {
    poly(g, [...curve(-XA, XA, z0), ...curve(XA, -XA, z1)]);
    g.fillStyle = fill;
    g.fill();
  }
  // streaks of three lengths, by turns
  g.beginPath();
  for (let k = -9; k <= 9; k++) {
    const x = (k / 9.7) * XA, y = lipY(x, H), m = (k + 9) % 3;
    g.moveTo(x, y + H * [0.05, 0.3, 0.16][m]);
    g.lineTo(x, y + H * [0.62, 0.94, 0.8][m]);
  }
  g.strokeStyle = "rgba(64,146,134,.45)";
  g.lineWidth = Math.max(0.8 / upx, 0.015);
  g.stroke();
  // ink down the curtain's two ends and along its foot only
  path(g, [-XA, lipY(-XA, H), ...curve(-XA, XA, 0), XA, lipY(XA, H)]);
  g.lineJoin = "round";
  ink(g, upx, 1);
}

/** The banks at the table's side corners: Goat Island's trees, Table Rock's terrace. */
function banks(g, upx) {
  poly(g, [...at(-A, B, H), ...at(-A, B - 0.62, H), ...at(-A + 0.36, B, H)]);
  fillInk(g, upx, "#5f8f3e", 0.9);
  poly(g, [...at(B, -A, H), ...at(B - 0.62, -A, H), ...at(B, -A + 0.36, H)]);
  fillInk(g, upx, "#cfc8b6", 0.9);
  for (const [du, dv, r, col] of [[0.06, -0.36, 0.11, "#4f7a3a"], [0.07, -0.18, 0.13, "#3f6e36"],
    [0.16, -0.06, 0.11, "#5f8f3e"]]) {
    const [x, y] = at(-A + du, B + dv, H);
    roundTree(g, upx, x, y, r, col);
  }
  const [x, y] = at(B - 0.2, -A + 0.07, H);
  roundTree(g, upx, x, y, 0.1, "#4f7a3a");
}

/** Mist at the curtain's foot: opaque puffs, outlined as one cloud, tallest in the middle. */
function mist(g, upx) {
  const y0 = lipY(0, 0);
  const puffs = [[0, y0 + 0.02, 0.12], [-0.15, y0 + 0.06, 0.1], [0.16, y0 + 0.07, 0.1],
    [0.06, y0 - 0.07, 0.08], [-0.09, y0 - 0.04, 0.075]];
  for (const x of [-0.46, -0.37, -0.27, 0.28, 0.38, 0.47]) {
    puffs.push([x, lipY(x, 0) + 0.02, 0.06]);
  }
  g.beginPath();
  for (const [x, y, r] of puffs) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  }
  ink(g, upx, 1.1, "rgba(70,112,124,.6)");
  g.fillStyle = "#fbfdfd";
  g.fill();
}

/** The tour boat in the pool: a red hull and a white cabin. */
function boat(g, upx) {
  const x = 0.26, y = 0.55;
  poly(g, [x - 0.14, y - 0.045, x + 0.15, y - 0.045, x + 0.1, y + 0.025, x - 0.11, y + 0.025]);
  fillInk(g, upx, "#c8402e", 0.8);
  g.beginPath();
  g.rect(x - 0.08, y - 0.105, 0.15, 0.06);
  fillInk(g, upx, "#f4f1ea", 0.8);
}

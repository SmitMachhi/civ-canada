// The Château Frontenac's grounds on Cap Diamant: the lawn, the forecourt, the Dufferin Terrace
// boardwalk along the cliff edge with its green-roofed kiosks, and the rock face dropping to the
// river side (lower right).
import { css, shade } from "../../../color.js";
import { P, fillPoly, foot, iso } from "./iso.js";

const ROCK = [132, 120, 104], PLANK = [206, 172, 124];

/** Paints the cape's ground (C from the piece's extent) under everything that stands. */
export function paintChateauGround(p, C) {
  const g = p.g, q = C.q;
  fillPoly(g, foot(0, 0, C.half, C.half), css(P.lawn));
  const [cx, cy] = iso(2.05 * q, 0);
  fillPoly(g, foot(cx, cy, q * 0.4, q * 1.9), css(P.plazaInner));
  // the terrace: a strip of planks along the cliff edge
  const u0 = C.half, u1 = C.half + q * 0.55;
  const [tx, ty] = iso((u0 + u1) / 2, 0);
  fillPoly(g, foot(tx, ty, (u1 - u0) / 2, C.half), css(PLANK));
  cliff(p, C, u1);
  if (p.detail < 1) {
    return;
  }
  g.beginPath();
  for (let v = -C.half + q * 0.4; v < C.half; v += q * 0.4) {
    g.moveTo(...iso(u0, v));
    g.lineTo(...iso(u1, v));
  }
  g.strokeStyle = css(shade(PLANK, -0.25), 0.6);
  g.lineWidth = p.px(0.5);
  g.stroke();
  // the railing along the edge
  g.beginPath();
  g.moveTo(...iso(u1, -C.half));
  g.lineTo(...iso(u1, C.half));
  g.strokeStyle = "rgba(44,56,44,.85)";
  g.lineWidth = Math.max(p.px(0.7), q * 0.05);
  g.stroke();
}

/**
 * The rock face below the terrace's edge (ground u = u1), running out toward the left so it
 * stays on the ground the piece reserves.
 */
function cliff(p, C, u1) {
  const g = p.g, q = C.q, drop = q * 0.95;
  const a = iso(u1, -C.half), b = iso(u1, C.half), c = iso(u1, C.half - drop * 1.2);
  const rg = g.createLinearGradient(0, a[1], 0, b[1] + drop);
  rg.addColorStop(0, css(shade(ROCK, 0.12)));
  rg.addColorStop(1, css(shade(ROCK, -0.4)));
  fillPoly(g, [a, b, [c[0], c[1] + drop], [a[0], a[1] + drop]], rg);
  if (p.detail < 1) {
    return;
  }
  // ledges and cracks in the rock
  g.beginPath();
  for (let k = 1; k < 8; k++) {
    const t = k / 8.6, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    g.moveTo(x, y + drop * 0.12);
    g.lineTo(x + q * (k % 2 ? 0.1 : -0.06), y + drop * (k % 3 ? 0.8 : 0.5));
  }
  g.strokeStyle = "rgba(50,42,34,.4)";
  g.lineWidth = p.px(0.6);
  g.stroke();
}

/** The kiosks on the terrace and the trees round the lawn: [{y, draw()}]. */
export function chateauGroundItems(p, C) {
  const q = C.q, items = [];
  const at = (u, v, draw) => {
    const [x, y] = iso(u * q, v * q);
    items.push({ y, draw: () => draw(x, y) });
  };
  for (const v of [-1.7, -0.55, 0.6, 1.75]) {
    at(C.half / q + 0.27, v, (x, y) => kiosk(p, x, y, q));
  }
  if (p.detail < 1) {
    return items;
  }
  const r = Math.max(q * 0.2, p.px(1.5));
  for (const v of [-2.25, 2.25]) {
    for (const u of [-2.1, -1.2, -0.3, 0.6]) {
      at(u, v, (x, y) => p.tree(x, y, r, u === -1.2));
    }
  }
  for (const v of [-1.3, -0.4, 0.5, 1.4]) {
    at(-2.2, v, (x, y) => p.tree(x, y, r));
  }
  // scrub at the foot of the cliff
  for (const v of [-1.35, -0.6, 0.3, 1.0, 1.55]) {
    at(4.05, v, (x, y) => p.tree(x, y, r * 0.8, v === 0.3));
  }
  return items;
}

/** A small kiosk on the terrace: white posts under a pointed green roof. */
function kiosk(p, x, y, q) {
  const g = p.g, r = Math.max(q * 0.15, p.px(1)), h = q * 0.3;
  g.fillStyle = "#f1ebde";
  g.fillRect(x - r * 0.8, y - h, r * 1.6, h);
  g.fillStyle = "rgba(60,50,40,.5)";
  g.fillRect(x - r * 0.25, y - h * 0.8, r * 0.5, h * 0.8);
  fillPoly(g, [[x - r * 1.35, y - h], [x, y - h], [x, y - h - r * 1.5]],
    css(shade(P.copper, 0.05)));
  fillPoly(g, [[x, y - h], [x + r * 1.35, y - h], [x, y - h - r * 1.5]],
    css(shade(P.copper, -0.3)));
}

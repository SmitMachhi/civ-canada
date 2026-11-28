// The grounds of Parliament Hill: the lawn and its walk out to the street wall, the wooded bluff
// over the river behind, trees, and the Centennial Flame on the lawn.
import { css, shade } from "../../../color.js";
import { P, fillPoly, foot, iso } from "./iso.js";

/** Paints the hill's ground (C from hillExtent) under everything that stands. */
export function paintHillGround(p, C) {
  const g = p.g, q = C.q;
  fillPoly(g, foot(0, 0, C.half, C.half), css(P.lawn));
  // the wooded top of the bluff along the back edge, above the river (a strip of water here read
  // as a canal between the street blocks, so the river is left to the map's own water)
  const bw = q * 0.6;
  const [bx, by] = iso(-C.half + bw / 2, 0);
  fillPoly(g, foot(bx, by, bw / 2, C.half), css(shade(P.park, -0.22)));
  // the lawn out to the street
  const mu = (C.mallFrom + C.mallTo) / 2, mh = (C.mallTo - C.mallFrom) / 2;
  const [mx, my] = iso(mu, 0);
  fillPoly(g, foot(mx, my, mh, C.mallHalf), css(P.lawn));
  // the forecourt in front of the Centre Block and the walk on the axis
  const [fx, fy] = iso(q * 1.3, 0);
  fillPoly(g, foot(fx, fy, q * 0.3, q * 1.7), css(P.plazaInner));
  line(p, [q * 1.5, 0], [C.mallTo, 0], Math.max(p.px(1), q * 0.28), css(P.path));
  if (p.detail >= 1) {
    // the low stone wall along the street, open at the gates on the axis
    const w = Math.max(p.px(0.8), q * 0.1), u = C.mallTo - q * 0.1;
    for (const sv of [-1, 1]) {
      line(p, [u, sv * q * 0.25], [u, sv * C.mallHalf], w, css(P.kerb));
    }
  }
}

function line(p, [u0, v0], [u1, v1], width, style) {
  const g = p.g;
  const [ax, ay] = iso(u0, v0), [bx, by] = iso(u1, v1);
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(bx, by);
  g.strokeStyle = style;
  g.lineWidth = width;
  g.stroke();
}

/** Trees and the Centennial Flame: [{y, draw()}]. */
export function hillGroundItems(p, C) {
  const q = C.q, items = [];
  const at = (u, v, draw) => {
    const [x, y] = iso(u, v);
    items.push({ y, draw: () => draw(x, y) });
  };
  const fu = C.mallFrom + (C.mallTo - C.mallFrom) * 0.35;
  at(fu, 0, (x, y) => drawFlame(p, x, y, q));
  if (p.detail < 1) {
    return items;
  }
  const r = Math.max(q * 0.2, p.px(1.5));
  // along the top of the bluff, clear of the library
  const ub = -C.half + q * 0.32;
  for (let v = -C.half + q * 0.3; v < C.half; v += q * 0.62) {
    if (Math.abs(v) > q * 1.2) {
      at(ub, v, (x, y) => p.tree(x, y, r, Math.round(v / q) % 2 === 0));
    }
  }
  // beside the ends of the Centre Block, and at the street corners of the lawn
  for (const sv of [-1, 1]) {
    for (const u of [-1.3, 0, 1.3, 2.4]) {
      at(u * q, sv * q * 2.72, (x, y) => p.tree(x, y, r));
    }
    at(C.mallTo - q * 0.45, sv * C.mallHalf * 0.8, (x, y) => p.tree(x, y, r));
  }
  return items;
}

/** The Centennial Flame: a round stone basin of water with the flame burning in the middle. */
function drawFlame(p, x, y, q) {
  const g = p.g, r = Math.max(q * 0.34, p.px(1.5));
  g.beginPath();
  g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
  g.fillStyle = css(P.plaza);
  g.fill();
  if (p.detail >= 1) {
    g.beginPath();
    g.ellipse(x, y, r * 0.78, r * 0.42, 0, 0, Math.PI * 2);
    g.fillStyle = css(P.pond);
    g.fill();
  }
  const h = r * 1.3, w = r * 0.42;
  for (const [k, col] of [[1, "#f07a1a"], [0.6, "#ffd34d"]]) {
    g.beginPath();
    g.moveTo(x, y - h * k);
    g.quadraticCurveTo(x + w * k, y - h * 0.25 * k, x, y);
    g.quadraticCurveTo(x - w * k, y - h * 0.25 * k, x, y - h * k);
    g.fillStyle = col;
    g.fill();
  }
}

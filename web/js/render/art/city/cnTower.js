// The CN Tower on Toronto's tile: the concrete shaft tapering up from its three-legged base, the
// main pod and the SkyPod (cnTowerPod.js), the antenna mast, and the white domed stadium at its
// foot (rogersCentre.js).
import { css, shade } from "../../../color.js";
import { CONCRETE, drawPod, drawSkyPod } from "./cnTowerPod.js";
import { P, fillPoly, foot, iso } from "./iso.js";
import { drawDome } from "./rogersCentre.js";

/** Unit q and ground: a square of half size `half` round the hex centre (km). */
function extent(R, Rpx) {
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return { q, R, half: q * 2.4 };
}

const reserved = (u, v, L, C) => Math.abs(u) - L / 2 < C.half && Math.abs(v) - L / 2 < C.half;

// where things stand on the ground, in q: the tower, the stadium behind it to the west, lawns
const TOWER = [0.7, 0.05], DOME = [-1.2, -0.2];
const LAWNS = [[1.5, -1.5, 0.7, 0.7], [1.7, 1.5, 0.5, 0.7], [-0.3, 1.85, 0.9, 0.4]];
const TREES = [[1.1, -1.9], [1.9, -1.9], [1.9, -1.1], [1.7, 1.1], [1.7, 1.9], [-0.9, 1.85],
  [0.3, 1.85]];

/** A paved forecourt, a ring of paving round the tower's foot, and the lawns. */
function ground(p, C) {
  const g = p.g, q = C.q;
  fillPoly(g, foot(0, 0, C.half, C.half), css(P.plazaInner));
  for (const [u, v, a, b] of LAWNS) {
    const [x, y] = iso(u * q, v * q);
    fillPoly(g, foot(x, y, a * q, b * q), css(P.lawn));
  }
  const [tx, ty] = iso(TOWER[0] * q, TOWER[1] * q);
  g.beginPath();
  g.ellipse(tx, ty + q * 0.1, q * 1.25, q * 0.72, 0, 0, Math.PI * 2);
  g.fillStyle = css(P.plaza);
  g.fill();
}

/** The stadium behind, the tower in front of it to the east, and trees on the lawns. */
function items(p, C) {
  const q = C.q, out = [];
  const [tx, ty] = iso(TOWER[0] * q, TOWER[1] * q);
  const [dx, dy] = iso(DOME[0] * q, DOME[1] * q);
  out.push({ y: ty, draw: () => drawTower(p, tx, ty, q, C.R) });
  out.push({ y: dy, draw: () => drawDome(p, dx, dy, q) });
  if (p.detail >= 1) {
    const r = Math.max(q * 0.2, p.px(1.5));
    for (const [u, v] of TREES) {
      const [x, y] = iso(u * q, v * q);
      out.push({ y, draw: () => p.tree(x, y, r) });
    }
  }
  return out;
}

export const cnTower = { extent, reserved, ground, items, skyline: 0.3 };

// The main pod starts at 0.6 of the tower's height (553 m to the mast's tip); the SkyPod sits
// 0.3 of the way from the pod's roof to the tip, and the mast takes the rest.
const POD = 0.6, SKY = 0.3;

/**
 * The tower standing at screen (x, y). Its tip is 0.74 R above the hex centre at every zoom, just
 * under the city's name plate (banner/place.js lifts the plate 0.75 R). The widths have css px
 * floors, capped by the height so the pod does not swallow a small tower.
 */
function drawTower(p, x, y, q, R) {
  const H = R * 0.74 + y, tip = y - H;
  const w1 = Math.max(q * 0.3, Math.min(p.px(1.9), H * 0.09));
  const T = { x, y, zp: H * POD, wb: q * 1.5, w1 };
  p.shadow(foot(x, y, T.wb * 0.3, T.wb * 0.3), H * 0.5);
  const r = Math.max(q * 0.72, Math.min(w1 * 2.2, H * 0.2));
  const rs = Math.max(q * 0.3, w1 * 0.95);
  halo(p, T, tip, r);
  legs(p, T);
  const top = drawPod(p, x, y - T.zp, r, w1);
  const sky = top + (tip - top) * SKY;
  upper(p, x, top, w1 * 0.8, w1 * 0.62, sky);
  mast(p, x, drawSkyPod(p, x, sky, rs), tip, w1);
}

/** Half width of the shaft at fraction t of the way from the ground to the pod. */
const halfAt = (T, t) => T.w1 / 2 + ((T.wb - T.w1) / 2) * (1 - t) ** 2.6;

/** One side of the shaft's outline (s = -1 left, 1 right), from the foot up to the pod. */
function side(T, s, grow = 0) {
  const pts = [[T.x + s * (T.wb / 2 + grow), T.y + T.wb * 0.2]];
  for (let k = 1; k <= 10; k++) {
    pts.push([T.x + s * (halfAt(T, k / 10) + grow), T.y - (T.zp * k) / 10]);
  }
  return pts;
}

/** A dark halo round the shaft, the pod and the mast, so the needle stands out of the towers. */
function halo(p, T, tip, r) {
  const e = p.px(0.9), x = T.x, yp = T.y - T.zp;
  const up = [[x + T.w1 / 2 + e, yp], [x, tip - e], [x - T.w1 / 2 - e, yp]];
  fillPoly(p.g, [...side(T, -1, e), ...up.reverse(), ...side(T, 1, e).reverse()],
    "rgba(28,22,16,.55)");
  p.g.beginPath();
  p.g.ellipse(x, yp - r * 0.72, r * 1.02 + e, r * 1.02 + e, 0, 0, Math.PI * 2);
  p.g.fill();
}

/**
 * The shaft below the pod: two front legs flaring to the ground (the left lit, the right in
 * shade), the third leg seen between them, and the core's face with its lift shaft above.
 */
function legs(p, T) {
  const g = p.g, { x, y, zp, wb } = T, c = T.w1 * 0.24, zn = zp * 0.13, d = wb * 0.2;
  fillPoly(g, [[x - c, y - zn], [x + c, y - zn], [x + c * 1.7, y - d * 0.4],
    [x - c * 1.7, y - d * 0.4]], css(shade(CONCRETE, -0.5)));
  for (const s of [-1, 1]) {
    const pts = [...side(T, s), [x + s * c, y - zp], [x + s * c, y - zn],
      [x + s * (wb / 2 - wb * 0.24), y + d]];
    fillPoly(g, pts, css(shade(CONCRETE, s < 0 ? 0.1 : -0.3)));
    if (p.detail >= 1) {
      g.strokeStyle = "rgba(28,22,16,.5)";
      g.lineWidth = p.px(0.5);
      g.stroke();
    }
  }
  fillPoly(g, [[x - c, y - zn], [x - c, y - zp], [x + c, y - zp], [x + c, y - zn]],
    css(shade(CONCRETE, -0.12)));
  if (p.detail >= 1) {
    g.fillStyle = "rgba(46,58,74,.75)";
    g.fillRect(x - c * 0.3, y - zp, c * 0.6, zp - zn * 1.6);
  }
}

/** The slim upper shaft from the pod's roof (y0) to the SkyPod (y1): lit left, shaded right. */
function upper(p, x, y0, wa, wb, y1) {
  const g = p.g;
  fillPoly(g, [[x - wa / 2, y0], [x, y0], [x, y1], [x - wb / 2, y1]],
    css(shade(CONCRETE, 0.08)));
  fillPoly(g, [[x, y0], [x + wa / 2, y0], [x + wb / 2, y1], [x, y1]],
    css(shade(CONCRETE, -0.3)));
}

/** The antenna mast from y0 up to its tip at y1: stepped, white, with red bands close in. */
function mast(p, x, y0, y1, w1) {
  const g = p.g, w = Math.max(w1 * 0.42, p.px(1)), ym = y0 + (y1 - y0) * 0.45;
  fillPoly(g, [[x - w / 2, y0], [x + w / 2, y0], [x + w * 0.32, ym], [x - w * 0.32, ym]],
    "#efeae0");
  fillPoly(g, [[x - w * 0.24, ym], [x + w * 0.24, ym], [x + w * 0.1, y1], [x - w * 0.1, y1]],
    "#efeae0");
  if (p.detail >= 1) {
    g.fillStyle = "#c8402e";
    for (const t of [0.22, 0.45, 0.72]) {
      const ww = w * (t < 0.45 ? 0.8 : 0.44), hh = (y0 - y1) * 0.06;
      g.fillRect(x - ww / 2, y0 + (y1 - y0) * t - hh, ww, hh);
    }
  }
}

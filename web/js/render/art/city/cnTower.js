// The CN Tower on Toronto's tile: the slender concrete shaft on its three-legged base, the main
// pod with its dark glass ring, the small SkyPod above and the red-and-white antenna mast, with the
// white segmented dome of the stadium at its foot (rogersCentre.js).
import { css, shade } from "../../../color.js";
import { P, fillPoly, foot, iso } from "./iso.js";
import { drawDome } from "./rogersCentre.js";

const CONCRETE = [222, 216, 204];

/** Unit q and ground: a square of half size `half` round the hex centre (km). */
function extent(R, Rpx) {
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return { q, R, half: q * 2.4 };
}

const reserved = (u, v, L, C) => Math.abs(u) - L / 2 < C.half && Math.abs(v) - L / 2 < C.half;

/** A paved forecourt round the tower and a strip of lawn by the stadium. */
function ground(p, C) {
  const q = C.q;
  fillPoly(p.g, foot(0, 0, C.half, C.half), css(P.plazaInner));
  const [lx, ly] = iso(-q * 1.2, q * 1.3);
  fillPoly(p.g, foot(lx, ly, q * 0.9, q * 0.8), css(P.park));
}

/** The tower behind, the dome in front toward the lake (lower right). */
function items(p, C) {
  const q = C.q;
  const [tx, ty] = iso(-q * 0.9, -q * 0.5);
  const [dx, dy] = iso(q * 0.9, q * 0.7);
  return [
    { y: ty, draw: () => drawTower(p, tx, ty, q, C.R) },
    { y: dy, draw: () => drawDome(p, dx, dy, q) },
  ];
}

export const cnTower = { extent, reserved, ground, items, skyline: 0.3 };

// Heights as fractions of the tower: the main pod sits at 0.63 of the height to the mast top, the
// SkyPod at 0.81 (553 m overall).
const POD = 0.6, SKY = 0.78, MAST = 0.82;

/**
 * The tower standing at screen (x, y). Its height is in hex radii (not q) so it tops out just
 * under the city's banner plate at every zoom (banner/place.js lifts the plate 0.75 R).
 */
function drawTower(p, x, y, q, R) {
  const H = R * 0.74;
  const w0 = Math.max(q * 0.75, p.px(4)), w1 = Math.max(q * 0.24, p.px(1.8));
  p.shadow(foot(x, y, w0 * 0.5, w0 * 0.5), H * 0.55);
  outline(p, x, y, w0, w1, H);
  legs(p, x, y, w0, H * 0.09);
  shaft(p, x, y - H * 0.07, w0 * 0.55, w1, H * (POD - 0.07));
  pod(p, x, y - H * POD, q, w1);
  shaft(p, x, y - H * (POD + 0.05), w1 * 0.95, w1 * 0.7, H * (SKY - POD - 0.05));
  skyPod(p, x, y - H * SKY, q, w1);
  mast(p, x, y - H * (SKY + 0.02), H * (1 - SKY - 0.02), w1);
}

/** A dark halo round the shaft so the needle stands out of the towers behind it. */
function outline(p, x, y, w0, w1, H) {
  const g = p.g, e = p.px(0.9);
  fillPoly(g, [[x - w0 * 0.35 - e, y], [x + w0 * 0.35 + e, y], [x + w1 * 0.5 + e, y - H * POD],
    [x + w1 * 0.4 + e, y - H * SKY], [x, y - H - e], [x - w1 * 0.4 - e, y - H * SKY],
    [x - w1 * 0.5 - e, y - H * POD]], "rgba(28,22,16,.55)");
}

/** The three flared legs of the Y-shaped base: a lit left leg, a shaded right one, the front. */
function legs(p, x, y, w, h) {
  const g = p.g;
  fillPoly(g, [[x - w, y], [x - w * 0.12, y + w * 0.08], [x - w * 0.18, y - h], [x - w * 0.3,
    y - h]], css(shade(CONCRETE, 0.06)));
  fillPoly(g, [[x + w, y], [x + w * 0.12, y + w * 0.08], [x + w * 0.18, y - h], [x + w * 0.3,
    y - h]], css(shade(CONCRETE, -0.34)));
  fillPoly(g, [[x - w * 0.2, y + w * 0.1], [x + w * 0.2, y + w * 0.1], [x + w * 0.22, y - h],
    [x - w * 0.22, y - h]], css(shade(CONCRETE, -0.12)));
}

/** A tapering shaft from width wa at the bottom to wb at height h: lit left, shaded right. */
function shaft(p, x, y, wa, wb, h) {
  const g = p.g, k = 0.15;
  fillPoly(g, [[x - wa / 2, y], [x - wa * k, y], [x - wb * k, y - h], [x - wb / 2, y - h]],
    css(shade(CONCRETE, 0.08)));
  fillPoly(g, [[x - wa * k, y], [x + wa / 2, y], [x + wb / 2, y - h], [x - wb * k, y - h]],
    css(shade(CONCRETE, -0.3)));
  if (p.detail >= 1) {
    g.beginPath();
    g.moveTo(x - wa * k, y);
    g.lineTo(x - wb * k, y - h);
    g.strokeStyle = "rgba(255,250,235,.35)";
    g.lineWidth = p.px(0.5);
    g.stroke();
  }
}

/** A flat iso disc (ellipse) of half width r at height y, filled with a left-to-right shade. */
function disc(g, x, y, r, top, side, h) {
  const ry = r * 0.42;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, Math.PI);
  g.lineTo(x - r, y - h);
  g.ellipse(x, y - h, r, ry, 0, Math.PI, 0, true);
  g.closePath();
  const gr = g.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, css(shade(side, 0.1)));
  gr.addColorStop(0.45, css(side));
  gr.addColorStop(1, css(shade(side, -0.4)));
  g.fillStyle = gr;
  g.fill();
  g.beginPath();
  g.ellipse(x, y - h, r, ry, 0, 0, Math.PI * 2);
  g.fillStyle = css(top);
  g.fill();
}

/** The main pod: a flared white skirt, the dark glass ring of the decks, a white crown. */
function pod(p, x, y, q, w1) {
  const g = p.g, r = Math.max(q * 1.0, w1 * 3), h = r * 0.34;
  g.beginPath();
  g.moveTo(x - w1 * 0.6, y + h * 1.3);
  g.lineTo(x - r * 0.9, y);
  g.lineTo(x + r * 0.9, y);
  g.lineTo(x + w1 * 0.6, y + h * 1.3);
  g.closePath();
  g.fillStyle = css(shade(CONCRETE, -0.16));
  g.fill();
  disc(g, x, y, r * 0.9, shade(CONCRETE, 0.1), CONCRETE, h * 0.5);
  disc(g, x, y - h * 0.5, r, [70, 86, 104], [52, 66, 84], h * 0.7);
  disc(g, x, y - h * 1.2, r * 0.86, shade(CONCRETE, 0.16), CONCRETE, h * 0.55);
  if (p.detail >= 1) {
    g.beginPath();
    g.ellipse(x, y - h * 0.85, r * 0.98, r * 0.4, 0, 0.15, Math.PI - 0.15);
    g.strokeStyle = "rgba(240,214,140,.55)";
    g.lineWidth = p.px(0.6);
    g.stroke();
  }
}

/** The SkyPod: a small dark ring with a white cap. */
function skyPod(p, x, y, q, w1) {
  const r = Math.max(q * 0.24, w1 * 1.2), h = r * 0.5;
  disc(p.g, x, y, r, [70, 86, 104], [52, 66, 84], h);
  disc(p.g, x, y - h, r * 0.85, shade(CONCRETE, 0.16), CONCRETE, h * 0.6);
}

/** The antenna mast, banded red and white close in, to a fine point. */
function mast(p, x, y, h, w1) {
  const g = p.g, w = Math.max(w1 * 0.36, p.px(0.9));
  fillPoly(g, [[x - w / 2, y], [x + w / 2, y], [x + w * 0.12, y - h], [x - w * 0.12, y - h]],
    "#ece6da");
  if (p.detail >= 1) {
    g.fillStyle = "#c8402e";
    for (const t of [0.18, 0.5, 0.8]) {
      const ww = w * (1 - t * 0.8);
      g.fillRect(x - ww / 2, y - h * t - h * 0.06, ww, h * 0.06);
    }
  }
}

// The Peace Tower: a tall slender sandstone shaft on the Centre Block's axis, a clock on each face
// near the top, corner pinnacles, a steep copper spire and the flag.
import { css, shade } from "../../../color.js";
import { lancet, onFace } from "./gothic.js";
import { P, fillPoly, foot, up } from "./iso.js";

/** The tower standing on the ground at screen (x, y); q is the hill's unit (hillExtent). */
export function drawPeaceTower(p, x, y, q) {
  // about 1:6 slender, three times the height of the range. Heights stay in q (no px floors) so
  // the flag stays under the city's name plate when zoomed out (banner/place.js).
  const t = Math.max(q * 0.17, p.px(1.1)), H = q * 2.7, hs = q * 1.1;
  const F = foot(x, y, t, t);
  p.shadow(F, H + hs * 0.5);
  const top = p.box(F, 0, H, P.sandstone);
  if (p.detail >= 1) {
    const [, E, S, W] = F;
    onFace(p.g, W, S, (len) => towerFace(p, len, H, q, false));
    onFace(p.g, S, E, (len) => towerFace(p, len, H, q, true));
    pinnacles(p, top, q);
  }
  // the spire, from a slightly inset top, lit on its SW face
  const Fs = foot(x, y - H, t * 0.86, t * 0.86);
  const tip = [x, y - H - hs];
  fillPoly(p.g, [Fs[3], Fs[2], tip], css(shade(P.copper, 0.08)));
  fillPoly(p.g, [Fs[2], Fs[1], tip], css(shade(P.copper, -0.3)));
  flag(p, tip, q);
}

/** One visible face: the arch of the porte-cochère, a column of lancets and the clock. */
function towerFace(p, len, H, q, front) {
  const g = p.g, m = len / 2;
  g.beginPath();
  if (front) {
    lancet(g, m, 0, len * 0.5, q * 0.42);
  }
  for (const z of [0.3, 0.52]) {
    lancet(g, m, -H * z, len * 0.22, H * 0.16);
  }
  g.fillStyle = front ? "rgba(36,28,20,.62)" : "rgba(64,50,36,.55)";
  g.fill();
  // the clock, just under the spire
  const r = Math.max(len * 0.34, p.px(1)), cy = -H + q * 0.34;
  g.beginPath();
  g.arc(m, cy, r, 0, Math.PI * 2);
  g.fillStyle = "#f4ecd2";
  g.fill();
  g.strokeStyle = "rgba(60,48,30,.85)";
  g.lineWidth = Math.max(p.px(0.4), r * 0.18);
  g.stroke();
  if (p.detail >= 2) {
    g.beginPath();
    g.moveTo(m, cy - r * 0.7);
    g.lineTo(m, cy);
    g.lineTo(m + r * 0.5, cy + r * 0.2);
    g.strokeStyle = "rgba(30,24,16,.9)";
    g.lineWidth = Math.max(p.px(0.35), r * 0.12);
    g.stroke();
  }
}

/** Small copper-tipped pinnacles on the three visible top corners. */
function pinnacles(p, top, q) {
  const w = Math.max(q * 0.05, p.px(0.5)), h = q * 0.3;
  for (const c of [top.W, top.S, top.E]) {
    fillPoly(p.g, [[c[0] - w, c[1]], [c[0] + w, c[1]], up(c, h)], css(shade(P.copper, -0.1)));
  }
}

/** The flagpole on the spire's tip and the flag: red, white with a red maple leaf, red. */
function flag(p, tip, q) {
  const g = p.g;
  const w = Math.max(q * 0.34, p.px(2)), h = w / 2;
  const [fx, fy] = up(tip, q * 0.1 + h);
  g.beginPath();
  g.moveTo(tip[0], tip[1] + p.px(0.5));
  g.lineTo(fx, fy);
  g.strokeStyle = "rgba(46,40,32,.95)";
  g.lineWidth = Math.max(p.px(0.8), q * 0.035);
  g.stroke();
  g.fillStyle = "#d52b1e";
  g.fillRect(fx, fy, w, h);
  g.fillStyle = "#ffffff";
  g.fillRect(fx + w / 4, fy, w / 2, h);
  if (p.detail >= 1) {
    g.beginPath();
    g.arc(fx + w / 2, fy + h / 2, h * 0.26, 0, Math.PI * 2);
    g.fillStyle = "#d52b1e";
    g.fill();
  }
}

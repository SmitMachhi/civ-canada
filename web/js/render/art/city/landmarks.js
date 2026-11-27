// Small city landmarks: a white church with a steeple, a water tower and a fountain plaza.
import { css, mix, shade } from "../../../color.js";
import { gable } from "./house.js";
import { P, fillPoly, foot, iso, up } from "./iso.js";

/** A white church with a gabled nave along A and a steeple at its front (lower right) end. */
export function drawChurch(p, x, y, sz, accent) {
  const g = p.g;
  const roof = mix([88, 92, 104], accent, 0.35);
  const F = foot(x, y, sz, sz * 0.55);
  const hw = sz * 0.62;
  p.shadow(F, hw + sz * 0.4);
  gable(g, F, hw, sz * 0.48, P.white, roof, 0, p.detail >= 1 ? p.px(0.5) : 0);
  // steeple: a square tower, a belfry band and a spire in the province colour, a gold finial
  const [tx, ty] = iso(sz * 0.95, 0);
  const t = sz * 0.3, th = sz * 1.55, sh = sz * 1.15;
  const Ft = foot(x + tx, y + ty, t, t);
  p.shadow(Ft, th + sh * 0.6);
  const top = p.box(Ft, 0, th, P.white);
  if (p.detail >= 1) {
    const [, E, S, W] = Ft.map((q) => up(q, th * 0.72));
    const bh = th * 0.14;
    fillPoly(g, [W, S, up(S, bh), up(W, bh)], "rgba(60,52,44,.7)");
    fillPoly(g, [S, E, up(E, bh), up(S, bh)], "rgba(30,26,22,.75)");
  }
  const tip = [x + tx, y + ty - th - sh];
  fillPoly(g, [top.W, top.S, tip], css(shade(accent, 0.12)));
  fillPoly(g, [top.S, top.E, tip], css(shade(accent, -0.3)));
  g.beginPath();
  g.arc(tip[0], tip[1], Math.max(p.px(0.7), sz * 0.07), 0, Math.PI * 2);
  g.fillStyle = "#f0d27a";
  g.fill();
}

/** A water tower: four legs, a white tank with a band in the province colour and a conical cap. */
const TOWER_LEGS = [[-0.45, -0.18, 0.55], [0.45, -0.18, 0.55], [-0.5, 0.2, 0.9], [0.5, 0.2, 0.9]];

export function drawWaterTower(p, x, y, sz, accent) {
  const g = p.g;
  const z = sz * 1.9, rx = sz * 0.62, ry = rx * 0.5, th = sz * 0.7;
  g.beginPath();
  g.ellipse(x + z * 0.5, y + z * 0.2, rx * 1.1, ry * 0.9, 0, 0, Math.PI * 2);
  g.fillStyle = "rgba(22,18,12,.22)";
  g.fill();
  // legs (back pair darker)
  const lw = Math.max(p.px(0.7), sz * 0.07);
  for (const [lx, ly, a] of TOWER_LEGS) {
    g.beginPath();
    g.moveTo(x + lx * rx, y + ly * rx);
    g.lineTo(x + lx * rx * 0.55, y - z + ly * ry * 0.5);
    g.strokeStyle = `rgba(70,74,80,${a})`;
    g.lineWidth = lw;
    g.stroke();
  }
  const cy = y - z;
  const body = g.createLinearGradient(x - rx, 0, x + rx, 0);
  body.addColorStop(0, "#fbfaf6");
  body.addColorStop(0.5, "#e6e4de");
  body.addColorStop(1, "#9c9a96");
  g.beginPath();
  g.ellipse(x, cy, rx, ry, 0, 0, Math.PI);
  g.lineTo(x - rx, cy - th);
  g.ellipse(x, cy - th, rx, ry, 0, Math.PI, 2 * Math.PI);
  g.closePath();
  g.fillStyle = body;
  g.fill();
  // band in the province colour
  const b0 = cy - th * 0.38, bh = th * 0.28;
  g.beginPath();
  g.ellipse(x, b0, rx, ry, 0, 0, Math.PI);
  g.lineTo(x - rx, b0 - bh);
  g.ellipse(x, b0 - bh, rx, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = css(accent);
  g.fill();
  towerCap(g, x, cy, th, rx, ry, sz);
}

/** The water tower's conical cap, with a lit left side. */
function towerCap(g, x, cy, th, rx, ry, sz) {
  g.beginPath();
  g.ellipse(x, cy - th, rx, ry, 0, 0, Math.PI);
  g.lineTo(x, cy - th - sz * 0.55);
  g.closePath();
  g.fillStyle = "#d2d0ca";
  g.fill();
  g.beginPath();
  g.moveTo(x - rx, cy - th);
  g.lineTo(x, cy - th - sz * 0.55);
  g.lineTo(x - rx * 0.1, cy - th + ry);
  g.closePath();
  g.fillStyle = "rgba(255,255,255,.55)";
  g.fill();
}

export function drawPlaza(p, x, y, bh, accent) {
  const g = p.g;
  fillPoly(g, foot(x, y, bh * 0.72, bh * 0.72), css(P.plaza));
  const r = Math.max(bh * 0.24, p.px(1.4));
  g.beginPath();
  g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
  g.fillStyle = p.detail >= 1 ? "#6fb0d8" : css(accent);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,.7)";
  g.lineWidth = p.px(0.6);
  g.stroke();
  if (p.detail >= 2) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - r * 1.2);
    g.strokeStyle = "rgba(235,248,255,.85)";
    g.lineWidth = p.px(0.8);
    g.stroke();
  }
}

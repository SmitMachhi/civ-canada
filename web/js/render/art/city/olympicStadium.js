// The Olympic Stadium on Montréal's tile: a low oval concrete bowl whose ribs curve in over the
// stands to a pale roof, and the huge inclined tower leaning over it with cables fanning from its
// tip down to the roof (olympicTower.js), on the lawns and esplanade of the Olympic Park.
import { css, shade } from "../../../color.js";
import { P, fillPoly, foot, iso } from "./iso.js";
import { CONCRETE, drawMast } from "./olympicTower.js";

// a ground circle of radius r is an ellipse of radii r * KX, r * KY on screen (iso.js axes)
const KX = 1.2247, KY = 0.7071;
const HALO = "rgba(28,22,16,.5)";

/** Unit q and ground: a square of half size `half` round the hex centre (km). */
function extent(R, Rpx) {
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return { q, half: q * 3.0 };
}

const reserved = (u, v, L, C) => Math.abs(u) - L / 2 < C.half && Math.abs(v) - L / 2 < C.half;

/** The park's lawn, and the paved esplanade along the two near sides. */
function ground(p, C) {
  const q = C.q, w = q * 0.5;
  fillPoly(p.g, foot(0, 0, C.half, C.half), css(P.lawn));
  const [ax, ay] = iso(C.half - w, 0), [bx, by] = iso(0, C.half - w);
  fillPoly(p.g, foot(ax, ay, w, C.half), css(P.plazaInner));
  fillPoly(p.g, foot(bx, by, C.half, w), css(P.plazaInner));
}

/** The stadium, set back from the hex centre so open ground lies in front of it, and trees. */
function items(p, C) {
  const q = C.q, [x, y] = iso(-q * 0.5, -q * 0.5);
  const out = [{ y, draw: () => drawStadium(p, x, y, q) }];
  if (p.detail >= 1) {
    const r = Math.max(q * 0.2, p.px(1.5));
    for (const [u, v] of [[1.9, -2.4], [1.95, -1.2], [2.0, 0.2], [0.2, 2.0], [-1.2, 2.0],
      [1.6, 1.6]]) {
      const [tx, ty] = iso(u * q, v * q);
      out.push({ y: ty, draw: () => p.tree(tx, ty, r) });
    }
  }
  return out;
}

export const olympicStadium = { extent, reserved, ground, items, skyline: 0.22 };

function drawStadium(p, x, y, q) {
  const rb = q * 2.3, rx = rb * KX * 1.1, ry = rb * KY * 0.96, hb = q * 0.8, lift = q * 0.24;
  p.shadow(foot(x, y, rb * 0.8, rb * 0.8), hb + lift);
  bowl(p, x, y, rx, ry, hb);
  const top = y - hb - lift, fx = rx * 0.6, fy = ry * 0.6;
  if (p.detail >= 1) {
    ribs(p, x, y, rx, ry, hb, lift);
  }
  roof(p, x, top, fx, fy);
  const n = p.detail >= 1 ? 7 : 4;
  const anchors = Array.from({ length: n }, (_, k) =>
      [x + fx * (-0.72 + (1.44 * k) / (n - 1)), top + fy * (k % 2 ? 0.28 : -0.12)]);
  drawMast(p, x - rx * 1.04, y - ry * 0.1, q, anchors);
}

/** The bowl: a wall flaring out to the rim (lit on the left) and the ring of its top. */
function bowl(p, x, y, rx, ry, hb) {
  const g = p.g, k = 0.86, top = y - hb;
  const wall = () => {
    g.beginPath();
    g.ellipse(x, y, rx * k, ry * k, 0, 0, Math.PI);
    g.lineTo(x - rx, top);
    g.ellipse(x, top, rx, ry, 0, Math.PI, 0, true);
    g.closePath();
  };
  // a dark edge round the whole bowl, so the pale concrete stands out of the city
  wall();
  g.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
  g.strokeStyle = HALO;
  g.lineWidth = p.px(1.8);
  g.stroke();
  const gr = g.createLinearGradient(x - rx, 0, x + rx, 0);
  gr.addColorStop(0, css(shade(CONCRETE, 0.04)));
  gr.addColorStop(0.45, css(shade(CONCRETE, -0.1)));
  gr.addColorStop(1, css(shade(CONCRETE, -0.42)));
  wall();
  g.fillStyle = gr;
  g.fill();
  g.beginPath();
  g.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = css(shade(CONCRETE, 0.08));
  g.fill();
}

/** The ribs: up the wall on the near side, and in over the stands to the roof all round. */
function ribs(p, x, y, rx, ry, hb, lift) {
  const g = p.g, k = 0.86, top = y - hb;
  const n = Math.max(12, Math.min(34, Math.floor((rx * 5.2) / p.px(2.6))));
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a);
    if (s > 0) {
      g.moveTo(x + rx * k * c, y + ry * k * s);
      g.lineTo(x + rx * c, top + ry * s);
    }
    g.moveTo(x + rx * c, top + ry * s);
    g.lineTo(x + rx * 0.6 * c, top - lift + ry * 0.6 * s);
  }
  g.strokeStyle = "rgba(74,64,50,.5)";
  g.lineWidth = Math.max(p.px(0.6), rx * 0.012);
  g.stroke();
}

/** The roof over the field: an off-white oval membrane, its seams drawn toward the tower. */
function roof(p, x, y, rx, ry) {
  const g = p.g;
  const rg = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.1, x, y, rx * 1.05);
  rg.addColorStop(0, "#fcfbf6");
  rg.addColorStop(1, "#d8d6cd");
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = rg;
  g.fill();
  g.strokeStyle = "rgba(60,54,46,.55)";
  g.lineWidth = p.px(0.7);
  g.stroke();
  if (p.detail < 1) {
    return;
  }
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * Math.PI) / 9 + 0.3;
    g.moveTo(x - rx * 0.2, y - ry * 0.1);
    g.lineTo(x + rx * Math.cos(a), y + ry * Math.sin(a));
  }
  g.strokeStyle = "rgba(128,124,112,.4)";
  g.lineWidth = p.px(0.5);
  g.stroke();
}

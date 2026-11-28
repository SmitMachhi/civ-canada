// Shapes shared by the landmark sites (sites/landmarks.js): falling water and its mist, a
// lighthouse, smooth granite, a small boat and a snow-capped peak. Unit coordinates: the plinth
// top is the ellipse (0, 0.36) rx 0.98 ry 0.34; art stands from about y -1.4 to the plinth.
import { TAU, fillInk, ink, poly } from "./paint.js";

/**
 * The plinth's ground plane in the map's angled view: ground point (u, v), each in -0.7..0.7
 * (u runs to the lower right, v to the lower left, like city/iso.js), to unit screen coordinates.
 * The square |u|, |v| <= 0.7 fills the plinth top; heights are drawn straight up (y - h).
 */
export const plinthIso = (u, v) => [(u - v) * 0.69, 0.36 + (u + v) * 0.24];

/** Corners [N, E, S, W] of a box footprint centred at ground (u, v), half sizes a (u), b (v). */
export function plinthFoot(u, v, a, b) {
  return [plinthIso(u - a, v - b), plinthIso(u + a, v - b), plinthIso(u + a, v + b),
    plinthIso(u - a, v + b)];
}

/** Fill the current path as falling water: green at the brink, white at the foot. */
export function fallingWater(g, upx, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, "#5fae9a");
  gr.addColorStop(0.35, "#bfe6dc");
  gr.addColorStop(1, "#ffffff");
  fillInk(g, upx, gr, 0.9);
}

/** Vertical streaks of white water between x0 and x1 (at x, the top is top(x)). */
export function streaks(g, upx, x0, x1, top, y1, n = 7) {
  g.beginPath();
  for (let k = 0; k < n; k++) {
    const x = x0 + ((k + 0.5) / n) * (x1 - x0);
    g.moveTo(x, top(x) + 0.04);
    g.lineTo(x + 0.01, y1 - 0.03);
  }
  g.strokeStyle = "rgba(255,255,255,.75)";
  g.lineWidth = 0.9 / upx;
  g.stroke();
}

/** A rising cloud of mist: soft white puffs from (x, y), growing and fading upward. */
export function mist(g, x, y, w, h, puffs = 6) {
  for (let k = 0; k < puffs; k++) {
    const t = k / (puffs - 1);
    const px = x + Math.sin(k * 2.1) * w * 0.35, py = y - t * h;
    const r = w * (0.28 + t * 0.22);
    const gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, `rgba(255,255,255,${0.75 - t * 0.35})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
  }
}

/**
 * A lighthouse whose base stands at (x, y): a tapering white tower of height h and base width w,
 * an optional red band set, a gallery, a lantern of `lantern` colour and a dark cap.
 */
export function lighthouse(g, upx, x, y, h, w, { lantern = "#c8402e", bands = [] } = {}) {
  const top = y - h, wt = w * 0.66;
  poly(g, [x - w / 2, y, x - wt / 2, top, x + wt / 2, top, x + w / 2, y]);
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  gr.addColorStop(0, "#ffffff");
  gr.addColorStop(0.55, "#eeeae2");
  gr.addColorStop(1, "#b9b4aa");
  g.fillStyle = gr;
  g.fill();
  for (const [t0, t1] of bands) {
    g.save();
    g.clip();
    g.fillStyle = lantern;
    g.fillRect(x - w, y - h * t1, w * 2, h * (t1 - t0));
    g.restore();
    poly(g, [x - w / 2, y, x - wt / 2, top, x + wt / 2, top, x + w / 2, y]);
  }
  ink(g, upx, 1);
  // gallery, lantern and cap
  g.beginPath();
  g.rect(x - wt * 0.62, top - h * 0.04, wt * 1.24, h * 0.05);
  fillInk(g, upx, "#3a3430", 0.8);
  const lh = h * 0.17, lw = wt * 0.78;
  g.beginPath();
  g.rect(x - lw / 2, top - h * 0.04 - lh, lw, lh);
  fillInk(g, upx, lantern, 0.9);
  g.fillStyle = "rgba(255,236,160,.85)";
  g.fillRect(x - lw * 0.28, top - h * 0.04 - lh * 0.82, lw * 0.56, lh * 0.5);
  poly(g, [x - lw * 0.62, top - h * 0.04 - lh, x, top - h * 0.04 - lh - h * 0.1,
    x + lw * 0.62, top - h * 0.04 - lh]);
  fillInk(g, upx, lantern, 0.9);
}

/** A smooth rounded granite boulder centred at (x, y), half sizes rx, ry, lit from upper left. */
export function boulder(g, upx, x, y, rx, ry, col = "#c9c2b8") {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, Math.PI, 0);
  g.quadraticCurveTo(x + rx, y + ry * 0.35, x, y + ry * 0.35);
  g.quadraticCurveTo(x - rx, y + ry * 0.35, x - rx, y);
  const gr = g.createLinearGradient(x - rx, y - ry, x + rx * 0.6, y + ry * 0.4);
  gr.addColorStop(0, "#f2eee8");
  gr.addColorStop(0.5, col);
  gr.addColorStop(1, "#8d867e");
  fillInk(g, upx, gr, 0.8);
}

/** A small tour boat at (x, y) heading left: blue hull, white decks, a dark rail. */
export function boat(g, upx, x, y, s, hull = "#2c5a9c") {
  poly(g, [x - s, y - s * 0.22, x + s, y - s * 0.22, x + s * 0.78, y + s * 0.12,
    x - s * 0.82, y + s * 0.12]);
  fillInk(g, upx, hull, 0.8);
  poly(g, [x - s * 0.62, y - s * 0.22, x + s * 0.7, y - s * 0.22, x + s * 0.62, y - s * 0.52,
    x - s * 0.5, y - s * 0.52]);
  fillInk(g, upx, "#f4f1ea", 0.7);
  g.fillStyle = "rgba(40,52,70,.7)";
  g.fillRect(x - s * 0.44, y - s * 0.46, s * 1.0, s * 0.1);
  g.strokeStyle = "rgba(255,255,255,.8)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  g.moveTo(x + s * 1.0, y + s * 0.02);
  g.quadraticCurveTo(x + s * 1.35, y + s * 0.12, x + s * 1.6, y + s * 0.06);
  g.stroke();
}

/**
 * A mountain from its outline points [x0, y0, x1, y1, ...] (base first and last), rock-grey with
 * its right flank shaded, and a snow cap over the points above `snowY`.
 */
export function rockPeak(g, upx, pts, snowY, rock = "#7f8794") {
  poly(g, pts);
  fillInk(g, upx, rock, 1);
  g.save();
  poly(g, pts);
  g.clip();
  let top = 1;
  for (let k = 1; k < pts.length; k += 2) {
    top = Math.min(top, pts[k]);
  }
  const k = pts.indexOf(top) - 1, tx = pts[k];
  g.fillStyle = "rgba(20,24,34,.22)";
  g.fillRect(tx, top, 3, 3);
  const sg = g.createLinearGradient(0, top, 0, snowY + 0.12);
  sg.addColorStop(0, "#ffffff");
  sg.addColorStop(0.8, "#e8eef6");
  sg.addColorStop(1, "rgba(232,238,246,0)");
  g.fillStyle = sg;
  g.fillRect(-2, top - 0.1, 4, snowY - top + 0.22);
  g.restore();
  poly(g, pts);
  ink(g, upx, 1);
}

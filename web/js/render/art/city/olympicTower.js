// The Olympic Stadium's inclined tower: a tapering concrete mast that rises beside the bowl and
// leans over it at about 45 degrees, the low swimming centre at its foot, and the cables fanning
// from under its tip down to the roof.
import { css, shade } from "../../../color.js";
import { fillPoly } from "./iso.js";

export const CONCRETE = [226, 220, 206];

const HALO = "rgba(28,22,16,.55)", STEPS = 12;

/** The point at t along the quadratic curve from A to B with control C. */
function quad([A, C, B], t) {
  const s = 1 - t;
  return [s * s * A[0] + 2 * s * t * C[0] + t * t * B[0],
    s * s * A[1] + 2 * s * t * C[1] + t * t * B[1]];
}

const lerp = (m, n, t) => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t];

/**
 * The tower standing at screen (x, y) and leaning to the right over the roof, whose cable anchor
 * points are `anchors`; q is the piece's unit. Its height keeps the tip under the city's name
 * plate at every zoom (banner/place.js lifts the plate 0.75 R).
 */
export function drawMast(p, x, y, q, anchors) {
  const H = Math.min(q * 4.8, p.R * 0.64 - q * 0.9), reach = H * 0.82;
  const wb = Math.max(q * 1.5, p.px(3.4)), tw = Math.max(q * 0.2, p.px(0.8));
  const tip = [x + reach, y - H];
  // the back of the mast (toward the light) and its underside, foot to tip: gentle curves
  const back = [[x - wb * 0.55, y], [x - wb * 0.28 + reach * 0.4, y - H * 0.58],
    [tip[0] - tw * 0.65, tip[1] - tw * 0.75]];
  const under = [[x + wb * 0.45, y], [x + wb * 0.22 + reach * 0.46, y - H * 0.52],
    [tip[0] + tw * 0.65, tip[1] + tw * 0.75]];
  pool(p, x, y, q);
  const g = p.g;
  // the side of the mast, with a dark edge so it stands out of the towers behind it
  strip(g, back, under, 0, 1);
  g.strokeStyle = HALO;
  g.lineWidth = p.px(1.8);
  g.lineJoin = "round";
  g.stroke();
  g.fillStyle = css(shade(CONCRETE, -0.1));
  g.fill();
  strip(g, back, under, 0, 0.32);
  g.fillStyle = css(shade(CONCRETE, 0.12));
  g.fill();
  strip(g, back, under, 0.8, 1);
  g.fillStyle = css(shade(CONCRETE, -0.4));
  g.fill();
  if (p.detail >= 1) {
    // the observatory windows at the tip
    fillPoly(g, [quad(back, 0.9), back[2], under[2], quad(under, 0.9)], "rgba(52,66,84,.9)");
  }
  cables(p, under, anchors);
}

/** Path of the mast's band from fraction f0 to f1 of the way from its back to its underside. */
function strip(g, back, under, f0, f1) {
  g.beginPath();
  for (let k = 0; k <= STEPS; k++) {
    g.lineTo(...lerp(quad(back, k / STEPS), quad(under, k / STEPS), f0));
  }
  for (let k = STEPS; k >= 0; k--) {
    g.lineTo(...lerp(quad(back, k / STEPS), quad(under, k / STEPS), f1));
  }
  g.closePath();
}

/** The cables: from the underside near the tip, fanning down to the roof's anchor points. */
function cables(p, under, anchors) {
  const g = p.g, n = anchors.length;
  g.beginPath();
  anchors.forEach((to, k) => {
    g.moveTo(...quad(under, 0.7 + (0.27 * k) / Math.max(1, n - 1)));
    g.lineTo(...to);
  });
  g.strokeStyle = "rgba(50,46,40,.75)";
  g.lineWidth = p.px(p.detail >= 2 ? 0.7 : 0.55);
  g.stroke();
}

/** The swimming centre at the mast's foot: a low round shell with a band of dark glass. */
function pool(p, x, y, q) {
  const g = p.g, rx = q * 1.15, ry = q * 0.66, h = q * 0.34;
  const band = (z0, z1, style) => {
    g.beginPath();
    g.ellipse(x, y - z0, rx, ry, 0, 0, Math.PI);
    g.lineTo(x - rx, y - z1);
    g.ellipse(x, y - z1, rx, ry, 0, Math.PI, 0, true);
    g.closePath();
    g.fillStyle = style;
    g.fill();
  };
  const gr = g.createLinearGradient(x - rx, 0, x + rx, 0);
  gr.addColorStop(0, css(shade(CONCRETE, 0.04)));
  gr.addColorStop(1, css(shade(CONCRETE, -0.36)));
  band(0, h, gr);
  band(h * 0.3, h * 0.65, "rgba(46,54,66,.7)");
  g.beginPath();
  g.ellipse(x, y - h, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = css(shade(CONCRETE, 0.12));
  g.fill();
}

// The stadium at the CN Tower's foot: a low round drum with a dark band of glass under the white
// retractable roof, a shallow dome of curved panels.
import { foot, iso } from "./iso.js";

// a ground circle of radius r is an ellipse of radii r * KX, r * KY on screen (iso.js axes)
const KX = 1.2247, KY = 0.7071;

/** The stadium standing on the ground at screen (x, y); q is the CN Tower piece's unit. */
export function drawDome(p, x, y, q) {
  const g = p.g;
  const r = q * 1.2, rx = r * KX, ry = r * KY, h = q * 0.45, dh = q * 0.8;
  p.shadow(foot(x, y, r * 0.75, r * 0.75), h + dh * 0.5);
  // the drum: pale concrete, lit on the left, with a band of dark glass
  const gr = g.createLinearGradient(x - rx, 0, x + rx, 0);
  gr.addColorStop(0, "#e9e4d9");
  gr.addColorStop(0.45, "#d2ccbf");
  gr.addColorStop(1, "#8b867c");
  band(g, x, y, rx, ry, 0, h, gr);
  band(g, x, y, rx, ry, h * 0.4, h * 0.34, "rgba(40,48,60,.78)");
  // the roof: a shallow dome, lit from the upper left
  const top = y - h, hs = dh + ry * 0.25;
  const dg = g.createRadialGradient(x - rx * 0.4, top - hs * 0.7, rx * 0.1, x, top, rx * 1.15);
  dg.addColorStop(0, "#ffffff");
  dg.addColorStop(0.55, "#e9ecef");
  dg.addColorStop(1, "#a4abb3");
  g.beginPath();
  g.ellipse(x, top, rx, ry, 0, 0, Math.PI);
  g.ellipse(x, top, rx, hs, 0, Math.PI, 0);
  g.closePath();
  g.fillStyle = dg;
  g.fill();
  if (p.detail >= 1) {
    g.strokeStyle = "rgba(28,22,16,.5)";
    g.lineWidth = p.px(0.6);
    g.stroke();
    seams(p, x, top, r, dh);
  }
}

/** A cylinder band of the drum from height z0 to z0 + h. */
function band(g, x, y, rx, ry, z0, h, style) {
  g.beginPath();
  g.ellipse(x, y - z0, rx, ry, 0, 0, Math.PI);
  g.lineTo(x - rx, y - z0 - h);
  g.ellipse(x, y - z0 - h, rx, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = style;
  g.fill();
}

/**
 * The roof's panel seams: arcs over the dome along one ground axis, each from the rim at the
 * front up to the dome's crest line.
 */
function seams(p, x, top, r, dh) {
  const g = p.g;
  g.beginPath();
  for (const k of [-0.72, -0.4, -0.08, 0.24, 0.56, 0.84]) {
    const u = k * r, s = Math.sqrt(r * r - u * u);
    const [ax, ay] = iso(u, s), [mx, my] = iso(u, 0);
    const lift = dh * (1 - k * k);
    g.moveTo(x + ax, top + ay);
    g.quadraticCurveTo(x + (ax + mx) / 2 - lift * 0.1, top + (ay + my) / 2 - lift * 0.85,
      x + mx, top + my - lift);
  }
  g.strokeStyle = "rgba(96,106,120,.6)";
  g.lineWidth = p.px(0.5);
  g.stroke();
}

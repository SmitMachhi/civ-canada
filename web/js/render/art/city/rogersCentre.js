// The stadium at the CN Tower's foot: a low round drum with a dark window band under a white
// segmented retractable dome.
import { foot } from "./iso.js";

/** The dome standing on the ground at screen (x, y); q is the CN Tower piece's unit. */
export function drawDome(p, x, y, q) {
  const g = p.g;
  const r = q * 1.05, ry = r * 0.5, h = q * 0.36, dh = q * 0.5;
  p.shadow(foot(x, y, r * 0.7, r * 0.7), h + dh * 0.6);
  // the drum: pale concrete, lit on the left, with a band of dark windows
  const gr = g.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, "#e6e1d6");
  gr.addColorStop(0.5, "#cfc9bc");
  gr.addColorStop(1, "#8f8a80");
  band(g, x, y, r, ry, 0, h, gr);
  band(g, x, y, r, ry, h * 0.45, h * 0.3, "rgba(46,52,62,.7)");
  // the dome: a flattened half ellipse, lit from the upper left
  const top = y - h;
  const dg = g.createRadialGradient(x - r * 0.4, top - dh * 0.8, r * 0.1, x, top, r * 1.1);
  dg.addColorStop(0, "#ffffff");
  dg.addColorStop(0.6, "#e4e8ec");
  dg.addColorStop(1, "#a9b0b8");
  g.beginPath();
  g.ellipse(x, top, r, ry, 0, 0, Math.PI);
  g.ellipse(x, top, r, dh + ry * 0.2, 0, Math.PI, 0);
  g.closePath();
  g.fillStyle = dg;
  g.fill();
  if (p.detail >= 1) {
    seams(p, x, top, r, ry, dh);
  }
}

/** A cylinder band of the drum from height z0 to z0 + h. */
function band(g, x, y, r, ry, z0, h, style) {
  g.beginPath();
  g.ellipse(x, y - z0, r, ry, 0, 0, Math.PI);
  g.lineTo(x - r, y - z0 - h);
  g.ellipse(x, y - z0 - h, r, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = style;
  g.fill();
}

/** The roof's panel seams: arcs over the dome from front to back. */
function seams(p, x, top, r, ry, dh) {
  const g = p.g;
  g.beginPath();
  for (const k of [-0.5, 0, 0.5]) {
    g.moveTo(x + k * r, top + ry * Math.sqrt(1 - k * k));
    g.quadraticCurveTo(x + k * r * 0.7, top - dh * 0.9, x + k * r * 0.2, top - dh - ry * 0.15);
  }
  g.strokeStyle = "rgba(120,128,140,.55)";
  g.lineWidth = p.px(0.5);
  g.stroke();
}

// Shared painting helpers for the terrain sprites (all in R units; px = one device pixel).
import { parseHex } from "../../../color.js";

export const TAU = Math.PI * 2;

export const C = parseHex;

export const WARM = [255, 241, 196], COOL = [38, 52, 86];

export function softShadow(g, x, y, rx, ry, a) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(12,16,6,${a})`);
  gr.addColorStop(0.55, `rgba(12,16,6,${a * 0.55})`);
  gr.addColorStop(1, "rgba(12,16,6,0)");
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

export function hexClip(g, f) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * Math.PI) / 180;
    k ? g.lineTo(Math.cos(a) * f, Math.sin(a) * f) : g.moveTo(Math.cos(a) * f, Math.sin(a) * f);
  }
  g.closePath();
  g.clip();
}

export function poly(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

/** A smooth irregular closed blob (quadratic curves through edge midpoints). */
export function blobPath(g, x, y, rx, ry, r, n = 9, wob = 0.3) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, f = 1 - wob / 2 + r() * wob;
    pts.push([x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f]);
  }
  g.beginPath();
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  g.moveTo(m0[0], m0[1]);
  for (let k = 0; k < n; k++) {
    const p = pts[k], m = mid(p, pts[(k + 1) % n]);
    g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  g.closePath();
}

export function pickWeighted(r, weights) {
  let t = r() * weights.reduce((p, q) => p + q, 0);
  for (let k = 0; k < weights.length; k++) if ((t -= weights[k]) <= 0) return k;
  return weights.length - 1;
}

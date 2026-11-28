// The Château Frontenac's masonry: an orange-red brick block on a grey stone base, with pale
// stone trim under the eaves and rows of windows, under a steep copper roof with dormers and tall
// chimneys.
import { css, shade } from "../../../color.js";
import { hipRoof, onFace } from "./gothic.js";
import { P, fillPoly, foot } from "./iso.js";

export const BRICK = [194, 108, 66], TRIM = [232, 218, 190], STONE = [204, 196, 178];

const lerp = (m, n, t) => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t];

/**
 * A brick block standing at screen (x, y): half sizes a, b, wall height h, roof rise r (km),
 * `rows` storeys of windows; q is the château's unit. Returns the roof's corners (hipRoof).
 */
export function brickBlock(p, x, y, q, { a, b, h, r, rows }) {
  const F = foot(x, y, a, b);
  p.shadow(F, h + r * 0.5);
  p.box(F, 0, h, BRICK);
  if (p.detail >= 1) {
    const [, E, S, W] = F;
    onFace(p.g, W, S, (len) => facade(p, len, h, q, rows, 0));
    onFace(p.g, S, E, (len) => facade(p, len, h, q, rows, -0.32));
  }
  return hipRoof(p, x, y, a, b, h, r, P.copper);
}

/** One wall face (inside onFace): the stone base, the trim band and the windows. */
function facade(p, len, h, q, rows, dim) {
  const g = p.g, base = Math.min(h * 0.16, q * 0.24);
  g.fillStyle = css(shade(STONE, dim));
  g.fillRect(0, -base, len, base);
  g.fillStyle = css(shade(TRIM, dim));
  g.fillRect(0, -h + q * 0.05, len, q * 0.08);
  const n = Math.max(1, Math.round(len / Math.max(q * 0.3, p.px(2.4))));
  const w = Math.max(q * 0.09, p.px(0.6)), wh = Math.min(q * 0.17, (h * 0.5) / rows);
  g.fillStyle = dim ? "rgba(30,20,16,.62)" : "rgba(64,42,30,.62)";
  for (let k = 0; k < rows; k++) {
    const z = base + q * 0.08 + ((h - base - q * 0.3) * k) / rows;
    for (let i = 0; i < n; i++) {
      g.fillRect((len * (i + 0.5)) / n - w / 2, -z - wh, w, wh);
    }
  }
}

/**
 * `n` dormers on a roof slope, a third of the way up from its eave (e0 → e1) to its ridge
 * (r0 → r1): a pale stone front with a dark window under a pointed copper cap, `s` times life size.
 */
export function dormers(p, [e0, e1], [r0, r1], n, q, s = 1) {
  if (p.detail < 2) {
    return;
  }
  const g = p.g, w = Math.max(q * 0.11, p.px(0.8)) * s, h = w * 1.6;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const [x, y] = lerp(lerp(e0, e1, f), lerp(r0, r1, f), 0.3);
    g.fillStyle = css(TRIM);
    g.fillRect(x - w, y - h, w * 2, h);
    g.fillStyle = "rgba(40,30,24,.65)";
    g.fillRect(x - w * 0.45, y - h * 0.8, w * 0.9, h * 0.6);
    fillPoly(g, [[x - w * 1.25, y - h], [x + w * 1.25, y - h], [x, y - h - w * 1.9]],
      css(shade(P.copper, -0.22)));
  }
}

/** Tall brick chimneys with stone caps at the fractions `fs` along the ridge of roof k. */
export function chimneys(p, k, fs, q) {
  if (p.detail < 2) {
    return;
  }
  const g = p.g, w = Math.max(q * 0.07, p.px(0.6)), h = q * 0.42;
  for (const f of fs) {
    const [x, y] = lerp(k.A, k.B, f);
    g.fillStyle = css(shade(BRICK, 0.05));
    g.fillRect(x - w, y - h, w, h + q * 0.12);
    g.fillStyle = css(shade(BRICK, -0.32));
    g.fillRect(x, y - h, w, h + q * 0.12);
    g.fillStyle = css(TRIM);
    g.fillRect(x - w * 1.25, y - h - q * 0.05, w * 2.5, q * 0.06);
  }
}

// The Centre Block: a long sandstone Gothic Revival range under a steep copper roof, with taller
// corner pavilions and small towers flanking the Peace Tower (peaceTower.js stands in front).
import { css, shade } from "../../../color.js";
import { hipRoof, lancetRows, onFace } from "./gothic.js";
import { P, fillPoly, foot, iso } from "./iso.js";

/** The Centre Block at the hex centre, long axis along B; q is the hill's unit (hillExtent). */
export function drawCentreBlock(p, q) {
  const a = q * 0.95, b = q * 2.5, wh = q * 0.78;
  const F = foot(0, 0, a, b);
  p.shadow(F, wh + q * 0.3);
  p.box(F, 0, wh, P.sandstone);
  lancets(p, F, wh, q);
  dormers(p, hipRoof(p, 0, 0, a, b, wh, q * 0.36, P.copper), q);
  // the parts that rise above the range, back to front
  const parts = [];
  for (const sv of [-1, 1]) {
    // square corner pavilions, a storey taller, under steep pyramid roofs
    const c = q * 0.4;
    for (const su of [-1, 1]) {
      const u = su * (a - c * 0.8), v = sv * (b - c * 0.8);
      parts.push({ u, v, a: c, b: c, h: wh * 1.2, r: q * 0.6 });
    }
    // small towers on the front, either side of the centre
    parts.push({ u: a, v: sv * q * 1.2, a: q * 0.17, b: q * 0.17, h: wh * 1.35, r: q * 0.5 });
  }
  parts.sort((m, n) => m.u + m.v - (n.u + n.v));
  for (const t of parts) {
    const [x, y] = iso(t.u, t.v);
    const Ft = foot(x, y, t.a, t.b);
    p.shadow(Ft, t.h + t.r * 0.5);
    p.box(Ft, 0, t.h, P.sandstone);
    if (t.b > q * 0.25) {
      lancets(p, Ft, t.h, q);
    }
    hipRoof(p, x, y, t.a, t.b, t.h, t.r, P.copper);
  }
}

const lerp = (m, n, t) => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t];

/** A row of small sandstone dormers with pointed copper caps on the roof's front (SE) slope. */
function dormers(p, k, q) {
  if (p.detail < 1) {
    return;
  }
  const g = p.g, w = Math.max(q * 0.12, p.px(0.8)), h = w * 1.5, n = 7;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const [x, y] = lerp(lerp(k.E, k.S, f), lerp(k.A, k.B, f), 0.3);
    g.fillStyle = css(P.sandstone);
    g.fillRect(x - w, y - h, w * 2, h);
    g.fillStyle = "rgba(40,32,24,.6)";
    g.fillRect(x - w * 0.45, y - h * 0.8, w * 0.9, h * 0.6);
    fillPoly(g, [[x - w * 1.2, y - h], [x + w * 1.2, y - h], [x, y - h - w * 1.6]],
        css(shade(P.copper, -0.2)));
  }
}

/** Storeys of pointed windows on both visible faces of a box placed with p.box(). */
function lancets(p, F, wh, q) {
  if (p.detail < 1) {
    return;
  }
  const [, E, S, W] = F;
  const rows = p.detail >= 2 ? [[wh * 0.1, wh * 0.22], [wh * 0.4, wh * 0.22], [wh * 0.7, wh * 0.18]]
    : [[wh * 0.14, wh * 0.3], [wh * 0.56, wh * 0.3]];
  const pitch = Math.max(p.px(2.6), q * 0.3);
  onFace(p.g, W, S, (len) => lancetRows(p.g, len, q * 0.06, rows, pitch, "rgba(70,56,40,.5)"));
  onFace(p.g, S, E, (len) => lancetRows(p.g, len, q * 0.06, rows, pitch, "rgba(40,32,24,.5)"));
}

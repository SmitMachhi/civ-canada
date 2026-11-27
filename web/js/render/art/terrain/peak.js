// One mountain peak: a lit and a shaded face split by a ridge, gullies or desert bedding, and a
// jagged snow cap.
import { css, mix } from "../../../color.js";
import { C, poly } from "./paint.js";

export const HAZE = [150, 170, 190];

/** Peak p ({x, y, h, wl, wr, haze, foot}) in the style S of mountains.js MTN. */
export function drawPeak(g, p, S, r, px) {
  const col = (c) => css(p.haze ? mix(C(c), HAZE, p.haze) : C(c));
  const sh = peakShape(p, r);
  peakFaces(g, sh, p, S, px, col);
  peakGullies(g, sh, p, S, r, px, col);
  const snowF = peakSnow(g, sh, p, S, r);
  // Sunlit ridge highlight near the summit.
  const { L, top } = sh;
  g.beginPath();
  g.moveTo(L[2][0], L[2][1]);
  g.lineTo(L[3][0], L[3][1]);
  g.lineTo(top[0], top[1]);
  g.strokeStyle = snowF > 0 ? "rgba(255,255,255,.85)" : "rgba(255,240,210,.45)";
  g.lineWidth = Math.max(px * 1.2, 0.012);
  g.stroke();
}

/** The jittered outline: left flank L, right flank Rr, the ridge between the faces. */
function peakShape(p, r) {
  const by = p.y, sx = p.x, sy = by - p.h;
  const L = [[sx - p.wl, by]], Rr = [];
  for (const t of [0.28, 0.52, 0.76]) {
    L.push([sx - p.wl * (1 - t) + (r() - 0.5) * 0.05, by - p.h * t + (r() - 0.5) * p.h * 0.1]);
    Rr.push([sx + p.wr * (1 - t) + (r() - 0.5) * 0.05, by - p.h * t + (r() - 0.5) * p.h * 0.1]);
  }
  Rr.reverse(); // summit → base
  const top = [sx, sy];
  const rEnd = sx + p.wr * (0.15 + r() * 0.15);
  const ridge = [top];
  for (const t of [0.22, 0.45, 0.7]) {
    ridge.push([sx + (rEnd - sx) * t + (r() - 0.5) * 0.09, sy + p.h * t]);
  }
  ridge.push([rEnd, by]);
  const lit = [...L, top, ...ridge.slice(1)];
  const shd = [top, ...Rr, [sx + p.wr, by], ...ridge.slice(1).reverse()];
  const sil = [...L, top, ...Rr, [sx + p.wr, by]];
  return { by, sx, sy, L, top, ridge, lit, shd, sil };
}

/** Outline under the faces, then the lit and shaded faces. */
function peakFaces(g, { by, sx, sy, lit, shd, sil }, p, S, px, col) {
  g.beginPath();
  sil.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = S.line;
  g.globalAlpha = p.haze ? 0.45 : 0.8;
  g.lineWidth = px * 2.2;
  g.stroke();
  g.globalAlpha = 1;
  let gr = g.createLinearGradient(sx - p.wl * 0.4, sy, sx - p.wl * 0.2, by);
  gr.addColorStop(0, col(S.lit));
  gr.addColorStop(1, col(S.lit2));
  poly(g, lit);
  g.fillStyle = gr;
  g.fill();
  gr = g.createLinearGradient(sx, sy, sx + p.wr * 0.4, by);
  gr.addColorStop(0, col(S.sh));
  gr.addColorStop(1, col(S.sh2));
  poly(g, shd);
  g.fillStyle = gr;
  g.fill();
}

/** Strata for desert rock; gullies on both faces. */
function peakGullies(g, { by, sx, sy, ridge, sil }, p, S, r, px, col) {
  if (S.strata) {
    g.save();
    poly(g, sil);
    g.clip();
    for (let yy = sy + p.h * 0.3, k = 0; yy < by - 0.04; yy += 0.09 + r() * 0.05, k++) {
      g.beginPath();
      g.moveTo(sx - p.wl - 0.1, yy);
      g.quadraticCurveTo(sx, yy + (r() - 0.5) * 0.05, sx + p.wr + 0.1, yy + 0.02);
      g.strokeStyle = k % 2 ? "rgba(255,214,160,.13)" : "rgba(90,36,14,.13)";
      g.lineWidth = 0.014;
      g.stroke();
    }
    g.restore();
  }
  g.lineWidth = Math.max(px, 0.012);
  for (let k = 1; k < ridge.length - 1; k++) {
    const [rx, ry] = ridge[k];
    g.beginPath();
    g.moveTo(rx, ry);
    g.quadraticCurveTo(rx - 0.06, ry + 0.08, rx - 0.12 - r() * 0.1, ry + 0.16 + r() * 0.1);
    g.strokeStyle = col(S.sh);
    g.globalAlpha = 0.55;
    g.stroke();
    g.beginPath();
    g.moveTo(rx + 0.02, ry + 0.02);
    g.quadraticCurveTo(rx + 0.08, ry + 0.1, rx + 0.12 + r() * 0.08, ry + 0.18 + r() * 0.08);
    g.strokeStyle = "rgba(255,255,255,.5)";
    g.globalAlpha = 0.28;
    g.stroke();
    g.globalAlpha = 1;
  }
}

/**
 * Snow cap: everything above a jagged snow line, white on the lit face and blue-grey in shade.
 * Returns the snow line as a fraction of the height (0 = none).
 */
function peakSnow(g, { sx, sy, lit, shd }, p, S, r) {
  const snowF = S.snow * (p.foot ? 0 : p.haze ? 0.85 : 1);
  if (!(snowF > 0)) return snowF;
  const y0 = sy + p.h * snowF;
  const cap = new Path2D();
  cap.moveTo(sx - p.wl - 0.2, sy - 0.2);
  cap.lineTo(sx + p.wr + 0.2, sy - 0.2);
  cap.lineTo(sx + p.wr + 0.2, y0 - p.h * 0.08);
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const xx = sx + p.wr + 0.1 - ((p.wl + p.wr + 0.2) * k) / n;
    const drip = k % 2 ? p.h * (0.05 + r() * 0.09) : -p.h * (0.02 + r() * 0.04);
    cap.lineTo(xx, y0 + drip - (xx - sx) * 0.12);
  }
  cap.lineTo(sx - p.wl - 0.2, y0);
  cap.closePath();
  for (const [face, color] of [[lit, "#f6f9fc"], [shd, "#aebfd4"]]) {
    g.save();
    poly(g, face);
    g.clip();
    g.fillStyle = p.haze ? css(mix(C(color), HAZE, p.haze * 0.6)) : color;
    g.fill(cap);
    g.restore();
  }
  return snowF;
}

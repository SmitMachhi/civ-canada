// Reference lines on a scatter: ratio lines y = k·x and the dashed x / y marks.
import { M, SANS } from "./scatterLabels.js";

function line(c, x0, y0, x1, y1) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

/** Lines y = k·x (e.g. home value at k years of income), labelled where they leave the plot. */
function ratioLines(c, S) {
  const { W, H, sx, sy } = S;
  const [x0, x1] = sx.domain, N = 24;
  for (const rl of S.o.refLines || []) {
    c.beginPath();
    let last = null;
    for (let i = 0; i <= N; i++) {
      const xv = sx.log ? x0 * (x1 / x0) ** (i / N) : x0 + ((x1 - x0) * i) / N;
      const px = sx(xv), py = sy(xv * rl.k);
      if (px == null || py == null) {
        continue;
      }
      if (i === 0) {
        c.moveTo(px, py);
      } else {
        c.lineTo(px, py);
      }
      if (py >= M.t && py <= H - M.b) {
        last = [px, py];
      }
    }
    c.stroke();
    if (!last || !rl.label) {
      continue;
    }
    c.textAlign = "right";
    c.fillText(rl.label, Math.min(last[0] - 3, W - M.r - 3), Math.max(M.t + 8, last[1] - 7));
  }
}

export function refs(c, S) {
  const { W, H, sx, sy, o } = S;
  c.setLineDash([4, 4]);
  c.strokeStyle = "rgba(236,208,142,.45)";
  c.fillStyle = "rgba(236,208,142,.75)";
  c.font = `10px ${SANS}`;
  ratioLines(c, S);
  for (const r of o.refX || []) {
    const px = sx(r.v);
    if (px == null) {
      continue;
    }
    line(c, px, M.t, px, H - M.b);
    c.textAlign = "left";
    if (r.label) {
      c.fillText(r.label, px + 3, M.t + 8);
    }
  }
  for (const r of o.refY || []) {
    const py = sy(r.v);
    if (py == null) {
      continue;
    }
    line(c, M.l, py, W - M.r, py);
    c.textAlign = "right";
    if (r.label) {
      c.fillText(r.label, W - M.r - 3, py - 7);
    }
  }
  c.setLineDash([]);
}

// Drawing for scatter.js: frame, axes, reference lines, points, labels, the brush.
// S = scatter state {o, W, H, sx, sy, pts: [{p, px, py, r}], hot, sel, brush, kept}.
import { logTicks, ticks } from "./util.js";
import { M, SANS, labels } from "./scatterLabels.js";

export { M };

function axisTicks(S, s) {
  const [d0, d1] = s.domain;
  return s.log ? logTicks(d0, d1) : ticks(d0, d1, S.W < 330 && s === S.sx ? 4 : 5);
}

function axes(c, S) {
  const { W, H, sx, sy, o } = S;
  c.font = `10px ${SANS}`;
  c.textBaseline = "middle";
  c.strokeStyle = "rgba(201,164,92,.13)";
  c.fillStyle = "rgba(232,220,192,.62)";
  c.lineWidth = 1;
  for (const v of axisTicks(S, sx)) {
    const p = Math.round(sx(v)) + 0.5;
    if (!(p >= M.l - 1 && p <= W - M.r + 1)) continue;
    c.beginPath();
    c.moveTo(p, M.t);
    c.lineTo(p, H - M.b);
    c.stroke();
    c.textAlign = "center";
    c.fillText((o.x?.fmt || String)(v), p, H - M.b + 10);
  }
  for (const v of axisTicks(S, sy)) {
    const p = Math.round(sy(v)) + 0.5;
    if (!(p >= M.t - 1 && p <= H - M.b + 1)) continue;
    c.beginPath();
    c.moveTo(M.l, p);
    c.lineTo(W - M.r, p);
    c.stroke();
    c.textAlign = "right";
    c.fillText((o.y?.fmt || String)(v), M.l - 5, p);
  }
  c.fillStyle = "rgba(236,208,142,.9)";
  c.font = "11px 'Palatino Linotype', Palatino, Georgia, serif";
  c.textAlign = "center";
  c.fillText(`${o.x?.label || ""}${sx.log ? " (log)" : ""}`, (M.l + W - M.r) / 2, H - 9);
  c.save();
  c.translate(11, (M.t + H - M.b) / 2);
  c.rotate(-Math.PI / 2);
  c.fillText(`${o.y?.label || ""}${sy.log ? " (log)" : ""}`, 0, 0);
  c.restore();
}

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
      if (px == null || py == null) continue;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
      if (py >= M.t && py <= H - M.b) last = [px, py];
    }
    c.stroke();
    if (!last || !rl.label) continue;
    c.textAlign = "right";
    c.fillText(rl.label, Math.min(last[0] - 3, W - M.r - 3), Math.max(M.t + 8, last[1] - 7));
  }
}

function refs(c, S) {
  const { W, H, sx, sy, o } = S;
  c.setLineDash([4, 4]);
  c.strokeStyle = "rgba(236,208,142,.45)";
  c.fillStyle = "rgba(236,208,142,.75)";
  c.font = `10px ${SANS}`;
  ratioLines(c, S);
  for (const r of o.refX || []) {
    const px = sx(r.v);
    if (px == null) continue;
    line(c, px, M.t, px, H - M.b);
    c.textAlign = "left";
    if (r.label) c.fillText(r.label, px + 3, M.t + 8);
  }
  for (const r of o.refY || []) {
    const py = sy(r.v);
    if (py == null) continue;
    line(c, M.l, py, W - M.r, py);
    c.textAlign = "right";
    if (r.label) c.fillText(r.label, W - M.r - 3, py - 7);
  }
  c.setLineDash([]);
}

function points(c, S) {
  const colorOf = S.o.color || (() => "#e0b54c");
  const dot = (q, faded) => {
    c.beginPath();
    c.arc(q.px, q.py, q.r, 0, Math.PI * 2);
    const fill = faded ? "#8c8270" : colorOf(q.p.c, q.p);
    c.globalAlpha = faded ? 0.16 : 0.8;
    // An estimated point (p.hollow) is a ring in its colour; a published one is filled.
    if (!q.p.hollow) {
      c.fillStyle = fill;
      c.fill();
    }
    c.globalAlpha = faded ? 0.25 : 0.9;
    c.lineWidth = q.p.hollow ? 1.6 : q.r > 4 ? 1 : 0.6;
    c.strokeStyle = q.p.hollow ? fill : "rgba(14,10,4,.9)";
    c.stroke();
  };
  const sel = S.sel;
  for (const q of S.pts) if (!sel || !sel.has(q.p.key)) dot(q, !!sel);
  if (sel) for (const q of S.pts) if (sel.has(q.p.key)) dot(q, false);
  c.globalAlpha = 1;
}

function rect(c, x0, y0, x1, y1, dashed) {
  c.save();
  if (dashed) c.setLineDash([4, 3]);
  c.fillStyle = dashed ? "rgba(236,208,142,.06)" : "rgba(236,208,142,.12)";
  c.strokeStyle = dashed ? "rgba(236,208,142,.75)" : "rgba(236,208,142,.9)";
  c.lineWidth = 1;
  const x = Math.min(x0, x1), y = Math.min(y0, y1);
  c.fillRect(x, y, Math.abs(x1 - x0), Math.abs(y1 - y0));
  c.strokeRect(x + 0.5, y + 0.5, Math.abs(x1 - x0), Math.abs(y1 - y0));
  c.restore();
}

function hotRing(c, h) {
  c.beginPath();
  c.arc(h.px, h.py, h.r + 3, 0, Math.PI * 2);
  c.lineWidth = 4;
  c.strokeStyle = "rgba(8,6,2,.9)";
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = "#fff3c4";
  c.stroke();
}

export function drawScatter(c, S) {
  const { W, H } = S;
  c.clearRect(0, 0, W, H);
  c.fillStyle = "rgba(0,0,0,.22)";
  c.fillRect(M.l, M.t, W - M.l - M.r, H - M.t - M.b);
  axes(c, S);
  c.save();
  c.beginPath();
  c.rect(M.l, M.t, W - M.l - M.r, H - M.t - M.b);
  c.clip();
  refs(c, S);
  points(c, S);
  if (S.o.labels?.length) labels(c, S);
  c.restore();
  const h = S.hot != null ? S.pts.find((q) => q.p.key === S.hot) : null;
  if (h) hotRing(c, h);
  const k = S.kept;
  if (k && S.sel && !S.brush) rect(c, S.sx(k.x0), S.sy(k.y0), S.sx(k.x1), S.sy(k.y1), true);
  if (S.brush) rect(c, S.brush.x0, S.brush.y0, S.brush.x1, S.brush.y1, false);
}

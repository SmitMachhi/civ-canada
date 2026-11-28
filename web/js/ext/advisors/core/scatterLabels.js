// Axis titles and point labels of the scatter plot, and the plot's margins.
import { drawEstIcon } from "../../../ui/estimate.js";

export const M = { l: 52, r: 12, t: 10, b: 38 };
export const SANS = "-apple-system, 'Segoe UI', system-ui, sans-serif";

/**
 * The axis titles; an estimated axis (x.est / y.est: estimates.json ids) gets the estimate icon
 * after its title. The icon cannot be hovered: the caller shows the same mark in the DOM nearby.
 */
export function axisTitles(c, S) {
  const { W, H, sx, sy, o } = S;
  c.fillStyle = "rgba(236,208,142,.9)";
  c.font = "11px 'Palatino Linotype', Palatino, Georgia, serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const tx = `${o.x?.label || ""}${sx.log ? " (log)" : ""}`;
  const ty = `${o.y?.label || ""}${sy.log ? " (log)" : ""}`;
  const mx = (M.l + W - M.r) / 2, my = (M.t + H - M.b) / 2;
  c.fillText(tx, mx, H - 9);
  drawEstIcon(c, o.x?.est, mx + c.measureText(tx).width / 2 + 9, H - 9, 12);
  c.save();
  c.translate(11, my);
  c.rotate(-Math.PI / 2);
  c.fillText(ty, 0, 0);
  c.restore();
  drawEstIcon(c, o.y?.est, 11, my - c.measureText(ty).width / 2 - 9, 12);
}

function spotFor(S, q, tw, placed) {
  const g = q.r + 3, h2 = 6.5;
  const spots = [[q.px + g, q.py], [q.px - g - tw, q.py], [q.px - tw / 2, q.py - g - h2],
    [q.px - tw / 2, q.py + g + h2]];
  for (const [x, y] of spots) {
    const b = { x0: x - 1, y0: y - h2, x1: x + tw + 1, y1: y + h2 };
    if (b.x0 < M.l || b.x1 > S.W - M.r || b.y0 < M.t || b.y1 > S.H - M.b) {
      continue;
    }
    if (placed.some((a) => a.dot !== q && b.x0 < a.x1 && b.x1 > a.x0 && b.y0 < a.y1
      && b.y1 > a.y0)) {
      continue;
    }
    return { x, y, b };
  }
  return null;
}

/** Labels in priority order, placed greedily right, left, above, below, or skipped. */
export function labels(c, S) {
  c.font = `600 10px ${SANS}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  const byKey = new Map(S.pts.map((q) => [q.p.key, q]));
  const list = S.o.labels.map((k) => byKey.get(k)).filter((q) => q && (!S.sel
    || S.sel.has(q.p.key)));
  const placed = list.map((q) => ({ x0: q.px - q.r, y0: q.py - q.r, x1: q.px + q.r,
    y1: q.py + q.r, dot: q }));
  for (const q of list) {
    const t = q.p.label || String(q.p.key);
    const at = spotFor(S, q, c.measureText(t).width, placed);
    if (!at) {
      continue;
    }
    placed.push(at.b);
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.strokeStyle = "rgba(10,14,20,.9)";
    c.strokeText(t, at.x, at.y);
    c.fillStyle = "#f3e7c8";
    c.fillText(t, at.x, at.y);
  }
}

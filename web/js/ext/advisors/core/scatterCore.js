// Layout, hit testing, tooltip and brushing of scatter.js (S = the scatter state).
import { clamp, esc, extent, fin, pad, scale } from "./util.js";
import { onWidth, sizeCanvas } from "./dom.js";
import { M, drawScatter } from "./scatterDraw.js";
import { estMark } from "../../../ui/estimate.js";

/** A domain widened to a real span when it is empty or reversed (log: x0.5..x2, else +-1). */
function fixDomain(d, log) {
  if (d[1] > d[0]) {
    return d;
  }
  if (log) {
    return [d[0] / 2, d[0] * 2];
  }
  return [d[0] - 1, d[0] + 1];
}

/** A point's size value, 0 when it has none. */
const sizeValue = (p) => (fin(p.s) ? p.s : 0);

function axisScales(S, valid) {
  const o = S.o, xl = !!o.x?.log, yl = !!o.y?.log;
  const xd = o.x?.domain || extent(valid.map((p) => p.x)) || [0, 1];
  const yd = o.y?.domain || extent(valid.map((p) => p.y)) || [0, 1];
  const fix = fixDomain;
  const dom = (axis, d, log, k) => (axis?.domain ? fix(d, log) : pad(fix(d, log), k, log));
  S.sx = scale(dom(o.x, xd, xl, 0.04), [M.l, S.W - M.r], { log: xl });
  S.sy = scale(dom(o.y, yd, yl, 0.05), [S.H - M.b, M.t], { log: yl });
}

export function layout(S) {
  const o = S.o;
  S.W = Math.max(220, Math.round(S.root.clientWidth || 400));
  S.H = o.height || 300;
  const ok = (v, log) => fin(v) && (!log || v > 0);
  const valid = (o.points || []).filter((p) => ok(p.x, o.x?.log) && ok(p.y, o.y?.log));
  axisScales(S, valid);
  const smax = o.size ? Math.max(1e-12, ...valid.map(sizeValue)) : 1;
  const rmax = o.size?.max ?? 13, rmin = o.size?.min ?? 2;
  const rOf = (p) => {
    if (!o.size) {
      return o.radius || 3;
    }
    return rmin + (rmax - rmin) * Math.sqrt(clamp(sizeValue(p) / smax, 0, 1));
  };
  S.pts = valid.map((p) => ({ p, px: clamp(S.sx(p.x), M.l, S.W - M.r),
    py: clamp(S.sy(p.y), M.t, S.H - M.b), r: rOf(p) })).sort((a, b) => b.r - a.r);
  S.cv.setAttribute("aria-label", o.ariaLabel || `Scatter plot of ${valid.length} points: `
    + `${o.y?.label || "y"} against ${o.x?.label || "x"}`);
  S.hint.textContent = o.brush === false ? ""
    : `${valid.length.toLocaleString("en-CA")} points · drag to select`;
  draw(S);
}

const draw = (S) => drawScatter(sizeCanvas(S.cv, S.W, S.H), S);

function hitAt(S, mx, my) {
  let best = null, bd = Infinity;
  for (const any of S.sel ? [false, true] : [true]) {
    for (let i = S.pts.length - 1; i >= 0; i--) {
      const q = S.pts[i];
      if (!any && !S.sel.has(q.p.key)) {
        continue;
      }
      const d = Math.hypot(q.px - mx, q.py - my);
      if (d <= q.r + 4 && d - q.r < bd) {
        best = q;
        bd = d - q.r;
      }
    }
    if (best) {
      return best;
    }
  }
  return best;
}

// The estimate mark of one value: the point's own (p.est[k]) or its whole column's.
const mark = (p, k, colIds) => estMark(p.est?.[k] ?? colIds, 11);

function tipHtml(o, p) {
  const f = (a) => esc((a?.fmt || String)(p[a === o.x ? "x" : "y"]));
  const rows = [`<b>${esc(p.title || p.row?.full || p.label || p.key)}</b>${p.sub
    ? ` <span class="sub">${esc(p.sub)}</span>` : ""}`,
  `${esc(o.x?.label || "x")}: <b>${f(o.x)}</b>${mark(p, "x", o.x?.est)}`,
  `${esc(o.y?.label || "y")}: <b>${f(o.y)}</b>${mark(p, "y", o.y?.est)}`];
  if (o.size && fin(p.s)) {
    rows.push(`${esc(o.size.label || "size")}: <b>${esc((o.size.fmt || String)(p.s))}</b>`
      + mark(p, "s", o.size.est));
  }
  if (o.colorLabel && p.c != null) {
    rows.push(`${esc(o.colorLabel)}: <b>${esc((o.colorFmt || String)(p.c))}</b>`
      + mark(p, "c", o.colorEst));
  }
  return rows.join("<br>");
}

function showTip(S, q) {
  const tip = S.tip;
  if (!q) {
    tip.hidden = true;
    return;
  }
  tip.innerHTML = tipHtml(S.o, q.p);
  tip.hidden = false;
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  tip.style.left = `${clamp(q.px + 12 + tw > S.W ? q.px - tw - 12 : q.px + 12, 0,
    Math.max(0, S.W - tw))}px`;
  tip.style.top = `${clamp(q.py - th / 2, 0, Math.max(0, S.H - th))}px`;
}

export function setHot(S, q) {
  const key = q ? q.p.key : null;
  if (key === S.hot) {
    return;
  }
  S.hot = key;
  draw(S);
  showTip(S, q);
  S.o.onHover?.(q ? q.p : null);
}

export function brushEnd(S) {
  const b = S.brush;
  const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1);
  const y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1);
  S.brush = null;
  const inside = S.pts.filter((q) => q.px >= x0 && q.px <= x1 && q.py >= y0 && q.py <= y1);
  S.sel = inside.length ? new Set(inside.map((q) => q.p.key)) : null;
  S.kept = S.sel ? { x0: S.sx.invert(x0), x1: S.sx.invert(x1), y0: S.sy.invert(y0),
    y1: S.sy.invert(y1) } : null;
  draw(S);
  S.o.onBrush?.(S.sel);
}

export function clearSel(S) {
  S.sel = null;
  draw(S);
  S.o.onBrush?.(null);
}

export { M, draw, hitAt, showTip };

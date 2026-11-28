// Canvas scatter plot: hover, click, drag-rectangle brushing, size-by and colour-by.
//
// createScatter(host, opts) → {update(opts), setHot(key), setSelected(Set|null), selected,
//   destroy()}
// opts: points: [{key, x, y, s?, c?, label, sub?, row?, hollow?, est?}] (a null x or y is left
//   out; hollow: an estimate, drawn as a ring; est: {x, y, s, c} estimates.json ids of this
//   point's own estimated values), x / y: {label, fmt(v), log, domain?, est?}, size: {label, fmt,
//   max = 13, min = 2, est?} | null, color: (c, p) → css, colorLabel, colorFmt, colorEst (est:
//   a whole column's ids), refLines: [{k, label}], refX / refY: [{v, label}], labels:
//   [key], height = 300, ariaLabel, onHover(point|null), onClick(point), onBrush(Set|null)
import { clamp } from "./util.js";
import { onWidth } from "./dom.js";
import { M, brushEnd, clearSel, draw, hitAt, layout, setHot, showTip } from "./scatterCore.js";

const posOf = (S, e) => {
  const r = S.cv.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};

function onMove(S, e) {
  const [mx, my] = posOf(S, e);
  const d = S.drag;
  if (d && S.o.brush !== false) {
    if (!d.moved && Math.hypot(mx - d.x0, my - d.y0) > 5) {
      d.moved = true;
    }
    if (d.moved) {
      S.brush = { x0: d.x0, y0: d.y0, x1: clamp(mx, M.l, S.W - M.r),
        y1: clamp(my, M.t, S.H - M.b) };
      S.tip.hidden = true;
      draw(S);
      return;
    }
  }
  if (e.pointerType === "mouse" || d) {
    setHot(S, hitAt(S, mx, my));
  }
}

function onUp(S, e) {
  const d = S.drag;
  S.drag = null;
  if (!d) {
    return;
  }
  if (d.moved && S.brush) {
    return brushEnd(S);
  }
  const q = hitAt(S, ...posOf(S, e));
  if (q) {
    if (e.pointerType !== "mouse") {
      setHot(S, q);
    }
    S.o.onClick?.(q.p);
  } else if (S.sel) {
    clearSel(S);
  }
}

function onKey(S, e) {
  if (e.key === "Escape") {
    if (S.hot != null || S.sel) {
      setHot(S, null);
      if (S.sel) {
        clearSel(S);
      }
      e.preventDefault();
      e.stopPropagation();
    }
    return;
  }
  if (!["ArrowLeft", "ArrowRight", "Enter"].includes(e.key) || !S.pts.length) {
    return;
  }
  const byX = [...S.pts].sort((a, b) => a.px - b.px);
  let i = byX.findIndex((q) => q.p.key === S.hot);
  e.preventDefault();
  if (e.key === "Enter") {
    if (i >= 0) {
      S.o.onClick?.(byX[i].p);
    }
    return;
  }
  if (e.key === "ArrowRight") {
    i = Math.min(byX.length - 1, i + 1);
  } else {
    i = Math.max(0, (i < 0 ? byX.length : i) - 1);
  }
  setHot(S, byX[i]);
}

function bind(S) {
  const cv = S.cv;
  cv.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) {
      return;
    }
    const [mx, my] = posOf(S, e);
    S.drag = { x0: mx, y0: my, moved: false };
    cv.setPointerCapture?.(e.pointerId);
  });
  cv.addEventListener("pointermove", (e) => onMove(S, e));
  cv.addEventListener("pointerup", (e) => onUp(S, e));
  cv.addEventListener("pointerleave", () => {
    if (!S.drag) {
      setHot(S, null);
    }
  });
  cv.addEventListener("pointercancel", () => {
    S.drag = null;
    S.brush = null;
    draw(S);
  });
  cv.addEventListener("keydown", (e) => onKey(S, e));
  cv.addEventListener("blur", () => setHot(S, null));
}

function build(host) {
  const root = document.createElement("div");
  root.className = "csl-scatter";
  const cv = document.createElement("canvas");
  cv.setAttribute("role", "img");
  cv.tabIndex = 0;
  const tip = document.createElement("div");
  tip.className = "csl-ptip";
  tip.hidden = true;
  tip.inert = true; // its estimate marks are a copy; focus stays on the canvas
  const hint = document.createElement("div");
  hint.className = "csl-shint";
  root.append(cv, tip, hint);
  host.appendChild(root);
  return { root, cv, tip, hint };
}

export function createScatter(host, opts) {
  const S = { ...build(host), o: opts, pts: [], hot: null, sel: null, brush: null, drag: null,
    kept: null };
  bind(S);
  const stopW = onWidth(S.root, () => layout(S));
  layout(S);
  return {
    el: S.root,
    update(next) {
      S.o = { ...S.o, ...next };
      layout(S);
    },
    setHot(key) {
      if (key === S.hot) {
        return;
      }
      S.hot = key ?? null;
      draw(S);
      showTip(S, S.hot != null ? S.pts.find((q) => q.p.key === S.hot) || null : null);
    },
    setSelected(set) {
      S.sel = set && set.size ? new Set(set) : null;
      S.kept = null;
      draw(S);
    },
    get selected() {
      return S.sel;
    },
    destroy() {
      stopW();
      S.root.remove();
    },
  };
}

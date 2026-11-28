// The highlighted band of lens values: hovering or dragging the legend's ramp (or a category
// swatch) picks a band of values, and the map dims every hex outside it. D is the dock state.
import { formatLensValue, lensValueAt } from "./format.js";
import { drawHist } from "./histogram.js";
import { catBand, isCategorical } from "./legend.js";

const HOVER_HALF = 0.08; // half-width of the hover band, in ramp units
// band edges snap to 1/80 of the ramp so tiny mouse moves don't re-render the map
const QUANT = 80;

export const same = (p, q) => (p === q) || (p && q && p[0] === q[0] && p[1] === q[1]);

export function setBand(D, b) {
  if (same(b, D.band)) {
    return;
  }
  D.band = b;
  showBand(D);
  D.opts.onBand(b);
}

function showCategoricalBand(D) {
  const { legend, active: l, band } = D;
  const hint = legend.querySelector(".lg-hint");
  let picked = -1;
  legend.querySelectorAll(".lg-cat").forEach((b) => {
    const on = !!band && same(catBand(l, +b.dataset.k), band);
    if (on) {
      picked = +b.dataset.k;
    }
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  legend.querySelector(".lg-cats")?.classList.toggle("filtered", !!band);
  if (hint) {
    hint.textContent = picked >= 0 ? `Showing only ${l.categories[picked].name}`
      : "Click a category to show only it";
    hint.classList.toggle("on", picked >= 0);
  }
}

export function showBand(D) {
  const { legend, active, band } = D;
  if (isCategorical(active)) {
    return showCategoricalBand(D);
  }
  const mark = legend.querySelector(".band-mark");
  const hint = legend.querySelector(".lg-hint");
  const scale = legend.querySelector(".lg-scale");
  if (!mark || !active) {
    return;
  }
  if (!band) {
    mark.hidden = true;
    hint.textContent = "Hover or drag the scale to show only that range";
    hint.classList.remove("on");
  } else {
    const a = Math.max(0, band[0]), b = Math.min(1, band[1]);
    mark.hidden = false;
    mark.style.left = a * 100 + "%";
    mark.style.width = Math.max(0.5, (b - a) * 100) + "%";
    const at = (t) => formatLensValue(active, lensValueAt(active, t));
    const lo = band[0] <= 0 ? "≤ " + at(b) : null;
    const hi = band[1] >= 1 ? "≥ " + at(a) : null;
    const txt = band[0] <= 0 && band[1] >= 1 ? "all values" : lo || hi || `${at(a)} – ${at(b)}`;
    hint.textContent = `Showing only ${txt}`;
    hint.classList.add("on");
    scale.setAttribute("aria-valuenow", String(Math.round(((a + b) / 2) * 100)));
  }
  drawHist(D);
}

// Normalise a raw [t0, t1] into a quantised band that reaches past the ends of the ramp when it
// touches them (so "the top" includes values above the domain).
function normBand(t0, t1) {
  let a = Math.min(t0, t1), b = Math.max(t0, t1);
  a = Math.round(a * QUANT) / QUANT;
  b = Math.round(b * QUANT) / QUANT;
  if (b - a < 1 / QUANT) {
    b = a + 1 / QUANT;
  }
  return [a <= 0 ? -Infinity : a, b >= 1 ? Infinity : b];
}

/** Pointer and key handling on the legend's ramp. */
export function wireScale(D, el) {
  const S = { dragFrom: null, center: 0.5 };
  const tAt = (e) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
  };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    S.dragFrom = tAt(e);
    setBand(D, normBand(S.dragFrom - HOVER_HALF / 2, S.dragFrom + HOVER_HALF / 2));
  });
  el.addEventListener("pointermove", (e) => moveBand(D, S, tAt, e));
  el.addEventListener("pointerup", (e) => {
    if (S.dragFrom == null) {
      return;
    }
    const wasTap = Math.abs(tAt(e) - S.dragFrom) <= 0.01;
    S.dragFrom = null;
    // Touch: a tap with no drag clears the highlight; a drag keeps it until the next tap.
    if (e.pointerType !== "mouse" && wasTap) {
      setBand(D, null);
    }
  });
  el.addEventListener("pointercancel", () => (S.dragFrom = null));
  el.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse" && S.dragFrom == null) {
      setBand(D, null);
    }
  });
  wireScaleKeys(D, el, S);
}

// Hover or drag on the ramp: a drag updates the band between the press and the pointer; a mouse
// hover shows the band around the pointer.
function moveBand(D, S, tAt, e) {
  const t = tAt(e);
  S.center = t;
  if (S.dragFrom != null) {
    if (Math.abs(t - S.dragFrom) > 0.01) {
      setBand(D, normBand(S.dragFrom, t));
    }
  } else if (e.pointerType === "mouse") {
    // Near either end the band runs off the ramp, so "the top" includes values above the domain.
    let a = t - HOVER_HALF, b = t + HOVER_HALF;
    if (b > 0.96) {
      b = 1;
    }
    if (a < 0.04) {
      a = 0;
    }
    setBand(D, normBand(a, b));
  }
}

function wireScaleKeys(D, el, S) {
  el.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key];
    if (step) {
      e.preventDefault();
      S.center = Math.max(0, Math.min(1, S.center + step));
      setBand(D, normBand(S.center - HOVER_HALF, S.center + HOVER_HALF));
    } else if (e.key === "Escape" && D.band) {
      e.stopPropagation();
      setBand(D, null);
    }
  });
  el.addEventListener("blur", () => D.band && S.dragFrom == null && setBand(D, null));
}

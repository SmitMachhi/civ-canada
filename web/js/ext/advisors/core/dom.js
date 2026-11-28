// DOM helpers for the advisor kit.
import { hasIcon, svgIcon } from "../../../icons.js";
import { esc } from "./util.js";

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (html != null) {
    e.innerHTML = html;
  }
  return e;
}

/** Calls fn at most once per animation frame. */
export function rafThrottle(fn) {
  let queued = false, args = null;
  return (...a) => {
    args = a;
    if (queued) {
      return;
    }
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      fn(...args);
    });
  };
}

/** Observe an element's width; calls fn(width) when it changes. Returns a disconnect fn. */
export function onWidth(node, fn) {
  if (typeof ResizeObserver !== "function") {
    return () => {};
  }
  let last = -1;
  const run = rafThrottle(() => {
    const w = Math.round(node.clientWidth);
    if (w > 0 && w !== last) {
      last = w;
      fn(w);
    }
  });
  const ro = new ResizeObserver(run);
  ro.observe(node);
  return () => ro.disconnect();
}

/** Set up a canvas for the device pixel ratio; returns the 2D context in css px. */
export function sizeCanvas(cv, w, h) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(w * dpr));
  cv.height = Math.max(1, Math.round(h * dpr));
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}

/** An icon of the app's own SVG set, or nothing (the advisors use no emoji). */
export function advIcon(id, size = 14) {
  return id && hasIcon(id) ? svgIcon(id, { size }) : "";
}

/** The SVG icon of a data object ({icon}: a lens, a yield, a resource type), or nothing. */
export const glyphOf = (o, size = 14) => advIcon(o?.icon, size);

export const closeSvg = (size = 10) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"
  aria-hidden="true" focusable="false"><path d="M5.5 5.5l13 13m0-13l-13 13" stroke="currentColor"
  stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>`;

export const caretSvg = (up) => `<svg class="arr" width="8" height="8" viewBox="0 0 10 10"
  aria-hidden="true" focusable="false"><path d="${up ? "M1 8h8L5 2z" : "M1 2h8L5 8z"}"
  fill="currentColor"/></svg>`;

/** A labelled "Clear" mini button for a selection line. */
export const clearBtn = (attr = "data-clear") =>
  `<button type="button" class="csl-mini" ${esc(attr)}>Clear</button>`;

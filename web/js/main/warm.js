// Sprite warm-up. The first render at a new zoom paints that zoom's terrain and city sprites
// (150-300 ms when zoomed in). Once the view settles, idle time paints them for the next zoom step
// in and out, a strip at a time, so a wheel notch or a +/- key lands on warm caches. Any camera
// move, lens or toggle change abandons the remaining work.
import { warmSprites } from "../render/map.js";
import { CACHE_MARGIN, cacheKey, record } from "./mapCache.js";

const WARM_STEPS = [1.25, 0.8]; // ~one wheel notch (e^±0.22) and one sprite bucket (2^±0.25)
const WARM_STRIPS = 6;
const idle = typeof requestIdleCallback === "function"
  ? (fn) => requestIdleCallback(fn, { timeout: 2000 })
  : (fn) => setTimeout(() => fn({ timeRemaining: () => 12, didTimeout: false }), 250);
const cancelIdle = typeof cancelIdleCallback === "function" ? cancelIdleCallback : clearTimeout;

export function createWarm() {
  return { cv: null, ctx: null, handle: 0, jobs: [], sig: "" };
}

const warmSig = (c) => `${c.cam.x},${c.cam.y},${c.cam.scale}|${cacheKey(c)}`;

export function scheduleWarm(c) {
  const { warm, cam } = c;
  if (warm.handle) {
    cancelIdle(warm.handle);
  }
  warm.handle = 0;
  warm.jobs = [];
  warm.sig = warmSig(c);
  const v = cam.view();
  const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2;
  for (const f of WARM_STEPS) {
    const s = cam.clampScale(cam.scale * f);
    if (Math.abs(s / cam.scale - 1) < 0.05) {
      continue; // at a zoom limit
    }
    const hw = (cam.w / 2 + CACHE_MARGIN) / s, hh = (cam.h / 2 + CACHE_MARGIN) / s;
    const y0 = cy - hh, sh = (2 * hh) / WARM_STRIPS;
    for (let k = 0; k < WARM_STRIPS; k++) {
      const y = y0 + k * sh;
      warm.jobs.push({ x0: cx - hw, x1: cx + hw, y0: y, y1: y0 + (k + 1) * sh, s, dpr: c.dpr });
    }
  }
  if (warm.jobs.length) {
    warm.handle = idle((d) => runWarm(c, d));
  }
}

function runWarm(c, deadline) {
  const { warm, cam, state } = c;
  warm.handle = 0;
  if (document.hidden || cam.moving || c.gestureZoom || warm.sig !== warmSig(c)) {
    warm.jobs = [];
    return;
  }
  if (!warm.cv) {
    warm.cv = document.createElement("canvas");
    warm.cv.width = warm.cv.height = 8; // stamps land off-canvas; only sprite caches get painted
    warm.ctx = warm.cv.getContext("2d");
  }
  do {
    const vp = warm.jobs.shift();
    try {
      const t0 = performance.now();
      warmSprites(warm.ctx, vp, c.w, {
        lens: state.lens, selectedCity: state.selectedCity, layers: c.staticLayers, app: c.app,
      });
      record(c.perf.warm, performance.now() - t0);
    } catch (err) {
      console.warn("sprite warm-up failed", err);
      warm.jobs = [];
    }
  } while (warm.jobs.length && deadline.timeRemaining() > 6);
  if (warm.jobs.length) {
    warm.handle = idle((d) => runWarm(c, d));
  }
}

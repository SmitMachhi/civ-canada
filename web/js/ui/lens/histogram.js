// The legend's histogram: the lens's hex values in bins, drawn on the canvas under the ramp.
import { lensScale } from "../../world.js";
import { rampColor, parseHex } from "../../color.js";

export const BINS = 40;

function histogram(D, lens) {
  if (D.histCache.has(lens.id)) {
    return D.histCache.get(lens.id);
  }
  const counts = new Array(BINS).fill(0);
  const t = lensScale(lens);
  const owner = D.w.raw.owner;
  let n = 0;
  for (let i = 0; i < lens.values.length; i++) {
    const v = lens.values[i];
    if (v == null || owner[i] < 0) {
      continue;
    }
    const tv = t(v);
    if (!Number.isFinite(tv)) {
      continue;
    }
    counts[Math.max(0, Math.min(BINS - 1, Math.floor(tv * BINS)))]++;
    n++;
  }
  const h = { counts, n, max: Math.max(1, ...counts) };
  D.histCache.set(lens.id, h);
  return h;
}

export function drawHist(D) {
  const { active, band } = D;
  const cv = D.legend.querySelector(".lg-hist");
  if (!cv || !active) {
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const cssW = cv.clientWidth || 256, cssH = cv.clientHeight || 38;
  if (cv.width !== Math.round(cssW * dpr)) {
    cv.width = Math.round(cssW * dpr);
  }
  if (cv.height !== Math.round(cssH * dpr)) {
    cv.height = Math.round(cssH * dpr);
  }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!active.ramp) {
    return;
  }
  ctx.clearRect(0, 0, cssW, cssH);
  const h = histogram(D, active);
  const stops = active.ramp.map(parseHex);
  const bw = cssW / BINS;
  for (let b = 0; b < BINS; b++) {
    const c = h.counts[b];
    if (!c) {
      continue;
    }
    const tc = (b + 0.5) / BINS;
    const hh = Math.max(1.5, Math.sqrt(c / h.max) * (cssH - 2));
    const inBand = !band || (tc >= band[0] && tc <= band[1]);
    const [r, g, bl] = rampColor(stops, tc);
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${inBand ? 1 : 0.22})`;
    ctx.fillRect(b * bw + 0.5, cssH - hh, Math.max(1, bw - 1), hh);
  }
  ctx.fillStyle = "rgba(201,164,92,.45)";
  ctx.fillRect(0, cssH - 1, cssW, 1);
}

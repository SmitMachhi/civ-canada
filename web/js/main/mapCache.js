// The cached static map. Tiles, glyphs, rivers, borders, labels and resources are rendered into
// an offscreen canvas covering the view plus a margin. Panning blits it; zooming blits it scaled
// and re-renders once the camera settles.
import { drawStatic, resourceFilterSig, layerError } from "../render/map.js";

export const CACHE_MARGIN = 160; // css px of map rendered beyond each edge of the viewport
const PAN_LEAD = 0.6; // a pan that runs off the cache re-renders it this share of the margin ahead

export function createMapCache() {
  const cv = document.createElement("canvas");
  const cache = { cv, key: null, vp: null, hits: { resources: [] } };
  return { cache, cctx: cache.cv.getContext("2d") };
}

/** Keep the last 60 timings (ms) in list. */
export function record(list, ms) {
  list.push(ms);
  if (list.length > 60) {
    list.shift();
  }
}

// Each registered layer's id, visibility and own sig() are part of the key, so toggling or
// restyling a layer re-renders the cache (and nothing else does).
function layersSig(c) {
  return c.staticLayers.map((l) => {
    let vis = 1, sig = "";
    try {
      vis = typeof l.visible !== "function" || l.visible() !== false ? 1 : 0;
      sig = vis && typeof l.sig === "function" ? String(l.sig() ?? "") : "";
    } catch (err) {
      layerError(l, "sig", err);
    }
    return `${l.id}:${vis}:${sig}`;
  }).join(";");
}

export function cacheKey(c) {
  const { state, cam } = c;
  return `${state.lens?.id ?? "terrain"}|${state.band ? state.band.join(",") : ""}`
    + `|${state.showResources ? 1 : 0}|${c.dpr}|${cam.w}x${cam.h}`
    + `|${state.selectedCity?.id ?? ""}|${resourceFilterSig(state.resourceFilter)}|${layersSig(c)}`;
}

// lead: [-1|0|1, -1|0|1], the direction a pan ran off the cache; the new cache reaches further
// that way (and less the other way, same size), so a steady pan re-renders less often.
export function renderStatic(c, lead = null) {
  const { cam, cache, state, dpr } = c;
  const t0 = performance.now();
  const s = cam.scale;
  const v = cam.view();
  const m = CACHE_MARGIN / s;
  const ox = lead ? lead[0] * PAN_LEAD * m : 0, oy = lead ? lead[1] * PAN_LEAD * m : 0;
  const vp = {
    x0: v.x0 - m + ox, y0: v.y0 - m + oy, x1: v.x1 + m + ox, y1: v.y1 + m + oy, s, dpr,
    cssW: cam.w + 2 * CACHE_MARGIN, cssH: cam.h + 2 * CACHE_MARGIN,
  };
  const W = Math.ceil(vp.cssW * dpr), H = Math.ceil(vp.cssH * dpr);
  if (cache.cv.width !== W || cache.cv.height !== H) {
    cache.cv.width = W;
    cache.cv.height = H;
  }
  const hitsOut = {};
  drawStatic(c.cctx, vp, c.w, {
    lens: state.lens, showResources: state.showResources, resourceFilter: state.resourceFilter,
    selectedCity: state.selectedCity, hits: hitsOut, layers: c.staticLayers, app: c.app,
  });
  cache.hits = { resources: hitsOut.resources || [] };
  cache.vp = vp;
  cache.key = cacheKey(c);
  record(c.perf.static, performance.now() - t0);
}

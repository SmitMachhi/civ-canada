// City tile sprites: two LRU caches with pixel budgets (normal and close-zoom tiles).
import { suburbPlans } from "./suburbPlan.js";

// Sprites cover x ∈ [-SX·R, SX·R] and y ∈ [-SY0·R, SY1·R] around the hex centre (towers rise above
// the hex).
export const SX = 1.0, SY0 = 1.55, SY1 = 1.0;

export const MAX_SPRITE_RPX = 220; // device px; tiles up to this size share the main sprite cache

// Bigger tiles (close zoom on a dpr-2/3 screen) get their own small cache, so panning there blits
// instead of repainting every building, without pushing the zoomed-out sprites out. Past
// MAX_BIG_RPX, or when the big cache is full of sprites used in the last BIG_KEEP_MS (a huge
// window), the tile is painted directly as before.
export const MAX_BIG_RPX = 480;

const BUDGET_PX = 14e6; // total sprite pixels kept (~56 MB)

const BIG_BUDGET_PX = 12e6; // ~48 MB, 10-25 close-zoom tiles

export const BIG_KEEP_MS = 500;

// map: key -> {cv, k, t}; insertion order = LRU
const makeCache = (budget) => ({ map: new Map(), px: 0, budget });

export const spriteCache = makeCache(BUDGET_PX), bigSpriteCache = makeCache(BIG_BUDGET_PX);

const newCanvas = (wd, ht) => {
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = wd;
    cv.height = ht;
    return cv;
  }
  return new OffscreenCanvas(wd, ht);
};

/** Drop every cached city sprite (e.g. after changing the art at runtime). */
export function clearCitySprites() {
  for (const c of [spriteCache, bigSpriteCache]) {
    c.map.clear();
    c.px = 0;
  }
  suburbPlans.clear();
}

const spriteSize = (k, R) => [Math.ceil(2 * SX * R * k), Math.ceil((SY0 + SY1) * R * k)];

/**
 * The cached sprite for key, or a newly painted one; null when the cache is too full of fresh
 * sprites (only for a cache with keepMs: then nothing used in the last keepMs is evicted and the
 * caller paints directly).
 */
export function getSprite(cache, key, k, R, paint, keepMs = 0) {
  const now = keepMs ? performance.now() : 0;
  let sp = cache.map.get(key);
  if (sp) {
    cache.map.delete(key);
    cache.map.set(key, sp);
    sp.t = now;
    return sp;
  }
  const [wd, ht] = spriteSize(k, R);
  for (const [kk, old] of cache.map) {
    if (cache.px + wd * ht <= cache.budget) {
      break;
    }
    if (keepMs && old.t > now - keepMs) {
      return null;
    }
    cache.map.delete(kk);
    cache.px -= old.cv.width * old.cv.height;
  }
  if (keepMs && cache.px + wd * ht > cache.budget) {
    return null;
  }
  const cv = newCanvas(wd, ht);
  const g = cv.getContext("2d");
  g.setTransform(k, 0, 0, k, SX * R * k, SY0 * R * k);
  paint(g, k);
  sp = { cv, k, t: now };
  cache.map.set(key, sp);
  cache.px += wd * ht;
  return sp;
}

export const bucket = (v, steps) => 2 ** (Math.ceil(Math.log2(v) * steps - 1e-9) / steps);

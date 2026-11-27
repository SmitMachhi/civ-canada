// Camera moves and easings for the trailer's shots. A camera key is {x, y (world km), rpx (hex
// radius in css px)}.
import { clamp01, lerp, smooth } from "./overlays.js";

/** Interpolate two camera keys: position linearly, zoom geometrically (so a zoom feels even). */
export function camAt(a, b, k) {
  return {
    x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k),
    rpx: Math.exp(lerp(Math.log(a.rpx), Math.log(b.rpx), k)),
  };
}

/** A zoom between two keys that keeps the ground under the moving point steady (no swing): the
 *  position follows 1/zoom, not time. */
export function camZoom(a, b, k) {
  const rpx = Math.exp(lerp(Math.log(a.rpx), Math.log(b.rpx), k));
  const u = Math.abs(1 / b.rpx - 1 / a.rpx) < 1e-9 ? k
    : (1 / rpx - 1 / a.rpx) / (1 / b.rpx - 1 / a.rpx);
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), rpx };
}

/** A flight between two far-apart keys: it rises (zooms out by up to 1 + h) mid-way, so the ground
 *  never streaks. */
export function camFly(a, b, k, h = 4) {
  const c = camAt(a, b, k);
  return { ...c, rpx: c.rpx / (1 + h * Math.sin(Math.PI * k)) };
}

/** A point part of the way from city a to city b (world km), for camera targets between places. */
export const between = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });

/** Quintic smootherstep: an even softer start and stop than smooth(). */
export const smoother = (k) => {
  k = clamp01(k);
  return k * k * k * (k * (6 * k - 15) + 10);
};
/** Slow-in, mostly constant speed, slow-out: for drifts that should never look parked. */
export const glide = (k) => 0.35 * clamp01(k) + 0.65 * smooth(k);
/** Gentle start, peak speed early, then a long settle to rest (quartic ease-out of k^1.3). */
export const easeOutQ = (k) => 1 - (1 - clamp01(k) ** 1.3) ** 4;

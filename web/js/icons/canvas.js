// Drawing icons on canvas: cached sprites per (icon, size, options), blitted centred.
import { DEFAULT_BG, DEFAULT_RING } from './colors.js';
import { paintIcon } from './medallion.js';
import { RAW, resolve } from './registry.js';

// Every (icon, size, device scale, colours, options) combination is painted once into an offscreen
// canvas and then blitted with drawImage, so a map full of medallions costs one image draw each.
const SPRITE_MAX = 1200;

const sprites = new Map(); // key -> {canvas, logical}

function newCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    return cv;
  }
  return null;
}

function padOf(size, o) {
  if (o.medallion) {
    return Math.ceil(size * 0.14 + 2);
  }
  if (o.shadow) {
    return Math.ceil(size * 0.18 + 2);
  }
  return 1;
}

function sprite(key, size, scale, o) {
  const id = `${key}|${size}|${scale}|${o.medallion ? 1 : 0}|${o.shadow ? 1 : 0}`
    + `|${o.bg || ''}|${o.ring || ''}|${o.color || ''}|${o.pips || 0}`;
  let sp = sprites.get(id);
  if (sp) {
    sprites.delete(id); // LRU: move to the end
    sprites.set(id, sp);
    return sp;
  }
  const pad = padOf(size, o);
  const logical = size + pad * 2;
  const px = Math.max(1, Math.ceil(logical * scale));
  const canvas = newCanvas(px, px);
  const c = canvas && canvas.getContext('2d');
  if (!c) {
    return null;
  }
  c.scale(px / logical, px / logical);
  paintIcon(c, key, logical / 2, logical / 2, size, o);
  sp = { canvas, logical };
  sprites.set(id, sp);
  if (sprites.size > SPRITE_MAX) {
    sprites.delete(sprites.keys().next().value);
  }
  return sp;
}

/** Drop every cached sprite (e.g. after changing the art at runtime). */
export function clearIconCache() {
  sprites.clear();
}

/**
 * Draw an icon centred at (x, y), `size` px across (in the context's current units).
 * opts: medallion (default true), bg (face colour), ring (rim metal colour), color (glyph colour;
 * auto-contrasts
 *       with the face when omitted), shadow (soft halo when medallion is false, default true),
 *       pips (0..5: lit value studs along the bottom of the rim; medallions of 16px and up).
 * Medallions under 15px switch to a simpler filled disk with a thin rim and a large flat glyph, so
 * they stay legible. Returns false when the id is unknown.
 */
export function drawIcon(ctx, id, x, y, size, opts = {}) {
  const key = resolve(id);
  if (!key || !(size > 0)) {
    return !!key;
  }
  const o = {
    medallion: opts.medallion ?? true,
    shadow: opts.shadow ?? true,
    bg: opts.bg || RAW[key].bg || DEFAULT_BG,
    ring: opts.ring || DEFAULT_RING,
    color: opts.color || '',
    pips: opts.pips || 0,
  };
  const t = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  const scale = t ? Math.hypot(t.a, t.b) || 1 : 1;
  const sizeB = Math.max(4, Math.round(size * 2) / 2);
  const scaleB = Math.max(0.25, Math.round(scale * 4) / 4);
  const sp = sizeB * scaleB <= 256 ? sprite(key, sizeB, scaleB, o) : null;
  if (!sp) {
    paintIcon(ctx, key, x, y, size, o); // huge or no offscreen canvas: paint directly
    return true;
  }
  let dx = x - sp.logical / 2, dy = y - sp.logical / 2;
  if (t && t.b === 0 && t.c === 0 && t.a > 0 && t.d > 0) {
    // snap to the device pixel grid so the sprite stays crisp
    dx = (Math.round(t.a * dx + t.e) - t.e) / t.a;
    dy = (Math.round(t.d * dy + t.f) - t.f) / t.d;
  }
  ctx.drawImage(sp.canvas, dx, dy, sp.logical, sp.logical);
  return true;
}

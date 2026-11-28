// Banner sprite cache: each banner is painted once into an offscreen canvas (per city, layout,
// selection and device scale) and then blitted, so panning costs one drawImage per banner.
import { paintBanner } from "./plate.js";
import { PAD, POINTER, TAB_H } from "./style.js";

const SPRITE_MAX = 500;
const sprites = new Map(); // key -> {m, canvas, cssW, cssH}

function newCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h);
  }
  if (typeof document === "undefined") {
    return null;
  }
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return cv;
}

/** The sprite for `key` ({m, canvas, cssW, cssH}), painted if missing; null without a canvas. */
export function bannerSprite(key, m, L, col, W, H, scale, flags) {
  let sp = sprites.get(key);
  if (sp && sp.m === m) {
    sprites.delete(key);
    sprites.set(key, sp);
    return sp;
  }
  const top = flags.badge ? TAB_H : 0; // the tab stands above the plate
  const cssW = W + PAD * 2, cssH = H + PAD * 2 + POINTER + top;
  const canvas = newCanvas(Math.ceil(cssW * scale), Math.ceil(cssH * scale));
  const c = canvas && canvas.getContext("2d");
  if (!c) {
    return null;
  }
  c.scale(scale, scale);
  paintBanner(c, PAD, PAD + top, W, m, L, col, flags);
  sp = { m, canvas, cssW, cssH };
  sprites.set(key, sp);
  if (sprites.size > SPRITE_MAX) {
    sprites.delete(sprites.keys().next().value);
  }
  return sp;
}

// Citizen figures for the City View's Citizens rows, drawn by render/art/people.js.
//
//   figureCanvas(key, cssH, dpr) → canvas   a cached canvas of one figure, cssH css px tall, 2:3
//   categoryColor(key) → "#rrggbb"           a category's clothing colour (legends, Canada's bar)
import { CITIZEN_KINDS, citizenKind, drawCitizen } from "../../render/art/people.js";

const cache = new Map(); // `${key}|${cssH}|${dpr}` → canvas

export function categoryColor(key) {
  return CITIZEN_KINDS[citizenKind(key)]?.cloth || "#8a8a8a";
}

export function figureCanvas(key, cssH, dpr = 1) {
  const k = `${key}|${cssH}|${dpr}`;
  let cv = cache.get(k);
  if (cv) {
    return cv;
  }
  const cssW = Math.round(cssH * 2 / 3);
  cv = document.createElement("canvas");
  cv.width = Math.ceil(cssW * dpr);
  cv.height = Math.ceil(cssH * dpr);
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);
  drawCitizen(ctx, key, cssW / 2, cssH / 2, cssH);
  cache.set(k, cv);
  return cv;
}

/** A fresh copy of a figure's canvas (a canvas element can sit in one place only). */
export function figureCopy(key, cssH, dpr) {
  const src = figureCanvas(key, cssH, dpr);
  const cv = document.createElement("canvas");
  cv.width = src.width;
  cv.height = src.height;
  cv.getContext("2d").drawImage(src, 0, 0);
  return cv;
}

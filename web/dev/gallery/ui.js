// Page plumbing shared by the gallery sections: canvases, section headings, labels and the world
// transform.
import { lodFor } from "../../js/render/art/lod.js";

export const R = 25; // km, as in world.json
export const TIERS = [8, 14, 28, 60]; // hex radius in css px: far, mid, near, close
export const DPR = Math.min(2, window.devicePixelRatio || 1);
export const opts = { outline: false, lodLabels: true };
export const SMALL = "10px -apple-system, system-ui, sans-serif";
export const NOTE = "10.5px -apple-system, system-ui, sans-serif";
const LABEL = "600 11px -apple-system, system-ui, sans-serif";

const cssVar = (name, fallback) =>
  getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
export const inkColor = () => cssVar("--ink", "#efe4c6");
export const dimColor = () => cssVar("--ink-dim", "#b9ab88");

/** How many columns of `colW` css px fit across the page. */
export const perRowFor = (colW) =>
  Math.max(1, Math.floor((Math.min(window.innerWidth, 1800) - 60) / colW));

export function makeCanvas(host, cssW, cssH) {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(cssW * DPR);
  cv.height = Math.ceil(cssH * DPR);
  cv.style.width = `${cssW}px`;
  cv.style.height = `${cssH}px`;
  const wrap = document.createElement("div");
  wrap.className = "scroll";
  wrap.appendChild(cv);
  host.appendChild(wrap);
  const ctx = cv.getContext("2d");
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return ctx;
}

export function section(id, title, text) {
  const s = document.createElement("section");
  s.id = id;
  s.innerHTML = `<h2>${title}</h2>${text ? `<p>${text}</p>` : ""}`;
  document.getElementById("gallery").appendChild(s);
  return s;
}

export function tierBlock(host, title, note = "") {
  const d = document.createElement("div");
  d.className = "tier";
  d.innerHTML = `<h3>${title}${note ? `<span class="muted">${note}</span>` : ""}</h3>`;
  host.appendChild(d);
  return d;
}

export const tierName = (Rpx) => `${lodFor(Rpx)} · R ${Rpx}px`;

export function text(ctx, str, x, y, o = {}) {
  const { font = LABEL, color = inkColor(), align = "center", base = "middle" } = o;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

/** Put world point (wx, wy) at css (px, py) with `s` css px per km. */
export function worldAt(ctx, px, py, wx, wy, s) {
  ctx.setTransform(DPR * s, 0, 0, DPR * s, DPR * (px - wx * s), DPR * (py - wy * s));
}

/** Path of grid cell i, scaled by f about its centre. */
export function hexPathAt(ctx, grid, i, f = 1) {
  const x = grid.cx(i), y = grid.cy(i);
  ctx.beginPath();
  ctx.moveTo(x + grid.corners[0][0] * f, y + grid.corners[0][1] * f);
  for (let k = 1; k < 6; k++) {
    ctx.lineTo(x + grid.corners[k][0] * f, y + grid.corners[k][1] * f);
  }
  ctx.closePath();
}

/** A plain land hex of radius R around world (0, 0), under a city tile or a site glyph. */
export function plainHex(ctx, s, fill, stroke) {
  ctx.beginPath();
  for (let j = 0; j < 6; j++) {
    const a = ((60 * j - 30) * Math.PI) / 180;
    const x = R * Math.cos(a), y = R * Math.sin(a);
    j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1 / s;
  ctx.stroke();
}

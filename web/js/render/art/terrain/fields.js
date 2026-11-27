// Cropland patchwork: one world-anchored pattern of fields, furrows and windbreaks, oriented by the
// survey grid of each region.
import { hash01 } from "../../../hex.js";
import { COVER } from "../../../terrain.js";
import { FOREIGN } from "../../../world.js";
import { css, shade } from "../../../color.js";
import { cityIsDot } from "../city.js";
import { makePattern, rng } from "../sprites.js";
import { treeLine } from "./crowns.js";
import { FOREIGN_ALPHA, bakedAlpha, hexRunsPath } from "./fill.js";
import { ALBERS, RAD, geo } from "./geo.js";
import { C, pickWeighted } from "./paint.js";

const FIELD_T = 256; // km per pattern tile (about six hexes across, so the repeat is hard to spot)

const FIELD_TILE_MAX_PX = 2048;

const FIELD_ALPHA = { far: 0.6, mid: 0.9, near: 1, close: 1 };

/**
 * Cells that get the field patchwork: cropland on flat or hilly ground, not under a full city tile.
 */
export function isFieldCell(w, i, Rpx) {
  if (w.cover[i] !== COVER.CROP || w.relief[i] > 1 || w.water[i]) return false;
  const city = w.cityByCell.get(i);
  return !city || cityIsDot(city, Rpx);
}

/** Field orientation region of a cell: {key, ang (rad), ox, oy (km pattern offset)}. */
function fieldRegion(w, i) {
  const t = geo(w, i);
  if (t && t.lon[i] < -82.5) {
    // Township-and-range country: fields squared to the meridians. Rotating north by the Albers
    // convergence n·(lon − lon0) per 3° band keeps them aligned with the real section lines.
    const band = Math.floor((t.lon[i] + 130) / 3);
    const lonMid = band * 3 - 130 + 1.5;
    const ang = -ALBERS.n * (lonMid - ALBERS.lon0) * RAD;
    return { key: `p${band}`, ang, ox: band * 37.3, oy: band * 23.9 };
  }
  // Metes-and-bounds country (or no projection): an irregular direction per ~280 km region.
  const bx = Math.floor(w.grid.cx(i) / 280), by = Math.floor(w.grid.cy(i) / 280);
  const id = bx * 7919 + by * 104729;
  const ang = [-0.42, -0.2, 0.12, 0.3, 0.52, -0.08][Math.floor(hash01(id, 5) * 6)];
  return { key: `e${bx},${by}`, ang, ox: hash01(id, 6) * FIELD_T, oy: hash01(id, 7) * FIELD_T };
}

export function drawFields(ctx, cells, w, s, dpr, lod, Rpx) {
  const groups = new Map();
  for (const i of cells) {
    if (!isFieldCell(w, i, Rpx)) continue;
    const reg = fieldRegion(w, i);
    const key = reg.key + (w.raw.owner[i] === FOREIGN ? "|f" : "");
    let gr = groups.get(key);
    if (!gr) groups.set(key, (gr = { reg, foreign: key.endsWith("|f"), cells: [] }));
    gr.cells.push(i);
  }
  if (!groups.size) return;
  // Pattern pixels per km: the power-of-two bucket of the zoom, capped so the tile canvas stays
  // small.
  let sb = 2 ** Math.round(Math.log2(s));
  while (FIELD_T * sb * dpr > FIELD_TILE_MAX_PX && sb > 1 / 64) sb /= 2;
  const dpx = sb * dpr;
  const base = FIELD_ALPHA[lod] ?? 1;
  const paint = bakedAlpha(base, (g, size) => {
    g.scale(size / FIELD_T, size / FIELD_T);
    paintFieldTile(g, dpx);
  });
  const pat = makePattern(ctx, `terrain-fields@${base}`, FIELD_T * sb, dpr, paint);
  for (const { reg, foreign, cells: list } of groups.values()) {
    const m = new DOMMatrix().translateSelf(reg.ox, reg.oy);
    pat.setTransform(m.rotateSelf(reg.ang / RAD).scaleSelf(1 / dpx));
    ctx.globalAlpha = foreign ? FOREIGN_ALPHA : 1;
    ctx.fillStyle = pat;
    ctx.fill(hexRunsPath(w.grid, list));
  }
  ctx.globalAlpha = 1;
}

// Crop colours (corn, soy, wheat, stubble, ploughed earth, hay) and their weights.
const CROPS = [
  ["#7f9f3c", 3], ["#94b04a", 2.5], ["#6c8c36", 2], ["#d8b84f", 2.5], ["#e2c86c", 1.5],
  ["#c9a446", 1.2], ["#d9cc98", 1], ["#a97f50", 1], ["#8d6a45", 0.8], ["#b4bf62", 1.2],
].map(([c, wgt]) => [C(c), wgt]);

const CROP_W = CROPS.map((c) => c[1]);

/**
 * One seamless tile of fields, painted in km (dpx = device px per km): lanes between fields,
 * furrows, windbreaks.
 */
function paintFieldTile(g, dpx) {
  const r = rng(4021);
  const T = FIELD_T, px = 1 / dpx;
  g.fillStyle = "#a18f5d"; // lanes and field margins
  g.fillRect(0, 0, T, T);
  const lane = Math.max(0.35, px * 0.9);
  const furrows = dpx >= 1.6;
  const breaks = [];
  for (let x = 0; x < T; ) {
    let cw = 13 + r() * 15;
    if (T - x - cw < 9) cw = T - x;
    for (let y = 0; y < T; ) {
      let rh = 9 + r() * 19;
      if (T - y - rh < 8) rh = T - y;
      // Some fields are split into two strips along their long side.
      const split = r() < 0.28 ? 2 : 1;
      for (let k = 0; k < split; k++) {
        const vert = cw > rh;
        const fx = vert ? x + (cw / split) * k : x, fy = vert ? y : y + (rh / split) * k;
        const fw = vert ? cw / split : cw, fh = vert ? rh : rh / split;
        paintField(g, r, fx + lane / 2, fy + lane / 2, fw - lane, fh - lane, px, furrows);
      }
      if (r() < 0.07) breaks.push([x, y + rh, cw, true]);
      y += rh;
    }
    if (r() < 0.2) breaks.push([x + cw, r() * T * 0.6, 30 + r() * 60, false]);
    x += cw;
  }
  // Windbreaks: soft continuous tree lines along a few lanes (never across the tile edge).
  if (dpx >= 1.2) {
    for (const [x0, y0, len, horiz] of breaks) {
      const pts = [];
      for (let t = 0; t <= len; t += 0.5) {
        const p = horiz ? [x0 + t, y0] : [x0, y0 + t];
        if (p[0] > 1 && p[0] < T - 1 && p[1] > 1 && p[1] < T - 1) pts.push(p);
      }
      if (pts.length > 3) treeLine(g, pts, 0.42, px, rng(Math.floor(x0 * 31 + y0 * 17)));
    }
  }
}

function paintField(g, r, x, y, fw, fh, px, furrows) {
  const c = CROPS[pickWeighted(r, CROP_W)][0];
  g.fillStyle = css(c);
  g.fillRect(x, y, fw, fh);
  // A soft within-field variation (wetter / drier ground), lit from the upper left.
  const gr = g.createLinearGradient(x, y, x + fw, y + fh);
  gr.addColorStop(0, "rgba(255,248,215,.16)");
  gr.addColorStop(0.6, "rgba(255,248,215,0)");
  gr.addColorStop(1, "rgba(40,30,0,.12)");
  g.fillStyle = gr;
  g.fillRect(x, y, fw, fh);
  if (furrows) {
    const step = Math.max(0.7, px * 3.2);
    const alongX = fw > fh ? r() < 0.8 : r() < 0.2;
    g.strokeStyle = css(shade(c, -0.28), 0.38);
    g.lineWidth = Math.max(px * 0.9, step * 0.28);
    g.beginPath();
    if (alongX) {
      for (let yy = y + step / 2; yy < y + fh; yy += step) {
        g.moveTo(x + 0.2, yy);
        g.lineTo(x + fw - 0.2, yy);
      }
    } else {
      for (let xx = x + step / 2; xx < x + fw; xx += step) {
        g.moveTo(xx, y + 0.2);
        g.lineTo(xx, y + fh - 0.2);
      }
    }
    g.stroke();
  }
  g.lineWidth = Math.max(px, 0.15);
  g.strokeStyle = "rgba(255,246,210,.3)";
  g.beginPath();
  g.moveTo(x, y + fh); g.lineTo(x, y); g.lineTo(x + fw, y);
  g.stroke();
  g.strokeStyle = "rgba(70,50,20,.3)";
  g.beginPath();
  g.moveTo(x + fw, y); g.lineTo(x + fw, y + fh); g.lineTo(x, y + fh);
  g.stroke();
}

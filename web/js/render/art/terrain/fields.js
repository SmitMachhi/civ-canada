// Cropland: one world-anchored pattern of fields, furrows and windbreaks per survey region, so
// fields run on across hexes.
import { hash01 } from "../../../hex.js";
import { COVER } from "../../../terrain.js";
import { FOREIGN } from "../../../world.js";
import { cityIsDot } from "../city.js";
import { makePattern } from "../sprites.js";
import { FIELD_T, paintPatchworkTile, paintSectionTile } from "./fieldTiles.js";
import { FOREIGN_ALPHA, bakedAlpha, hexRunsPath } from "./fill.js";
import { ALBERS, RAD, geo, sectionGrid } from "./geo.js";

const FIELD_TILE_MAX_PX = 2048;

const FIELD_ALPHA = { far: 0.6, mid: 0.9, near: 1, close: 1 };

/**
 * Cells that get the field patchwork: cropland on flat or hilly ground, not under a full city tile.
 */
export function isFieldCell(w, i, Rpx) {
  if (w.cover[i] !== COVER.CROP || w.relief[i] > 1 || w.water[i]) {
    return false;
  }
  const city = w.cityByCell.get(i);
  return !city || cityIsDot(city, Rpx);
}

/** Field orientation region of a cell: {key, ang (rad), ox, oy (km pattern offset)}. */
function fieldRegion(w, i) {
  if (sectionGrid(w, i)) {
    // Prairie survey grid: square sections squared to the meridians. Rotating north by the Albers
    // convergence n·(lon − lon0) per 3° band keeps them aligned with the real section lines.
    const t = geo(w, i);
    const band = Math.floor((t.lon[i] + 130) / 3);
    const lonMid = band * 3 - 130 + 1.5;
    const ang = -ALBERS.n * (lonMid - ALBERS.lon0) * RAD;
    return { key: `p${band}`, grid: true, ang, ox: band * 37.3, oy: band * 23.9 };
  }
  // Lots and concessions (or no projection): an irregular direction per ~280 km region.
  const bx = Math.floor(w.grid.cx(i) / 280), by = Math.floor(w.grid.cy(i) / 280);
  const id = bx * 7919 + by * 104729;
  const ang = [-0.42, -0.2, 0.12, 0.3, 0.52, -0.08][Math.floor(hash01(id, 5) * 6)];
  return { key: `e${bx},${by}`, ang, ox: hash01(id, 6) * FIELD_T, oy: hash01(id, 7) * FIELD_T };
}

export function drawFields(ctx, cells, w, s, dpr, lod, Rpx) {
  const groups = new Map();
  for (const i of cells) {
    if (!isFieldCell(w, i, Rpx)) {
      continue;
    }
    const reg = fieldRegion(w, i);
    const key = reg.key + (w.raw.owner[i] === FOREIGN ? "|f" : "");
    let gr = groups.get(key);
    if (!gr) {
      groups.set(key, (gr = { reg, foreign: key.endsWith("|f"), cells: [] }));
    }
    gr.cells.push(i);
  }
  if (!groups.size) {
    return;
  }
  // Pattern pixels per km: the power-of-two bucket of the zoom, capped so the tile canvas stays
  // small.
  let sb = 2 ** Math.round(Math.log2(s));
  while (FIELD_T * sb * dpr > FIELD_TILE_MAX_PX && sb > 1 / 64) {
    sb /= 2;
  }
  const dpx = sb * dpr;
  const base = FIELD_ALPHA[lod] ?? 1;
  const pats = {};
  const pattern = (grid) => {
    const name = grid ? "terrain-sections" : "terrain-fields";
    const paint = bakedAlpha(base, (g, size) => {
      g.scale(size / FIELD_T, size / FIELD_T);
      (grid ? paintSectionTile : paintPatchworkTile)(g, dpx);
    });
    return (pats[name] ??= makePattern(ctx, `${name}@${base}`, FIELD_T * sb, dpr, paint));
  };
  for (const { reg, foreign, cells: list } of groups.values()) {
    const pat = pattern(!!reg.grid);
    const m = new DOMMatrix().translateSelf(reg.ox, reg.oy);
    pat.setTransform(m.rotateSelf(reg.ang / RAD).scaleSelf(1 / dpx));
    ctx.globalAlpha = foreign ? FOREIGN_ALPHA : 1;
    ctx.fillStyle = pat;
    ctx.fill(hexRunsPath(w.grid, list));
  }
  ctx.globalAlpha = 1;
}

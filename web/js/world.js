// Derived, render-ready data computed once from world.json (+ lens colours on demand).
// Works with world.json v2 (water / relief / cover / pct / tables) and falls back to v1
// (`terrain` codes). The parts live in world/: borders.js (shading, province colours, border
// lines), colors.js (tile colours and lenses), labels.js (province names), resources.js and
// outline.js (a province by reference and its outline).
import { makeGrid } from "./hex.js";
import { V1_TERRAIN, resolveTables } from "./terrain.js";
import { css, parseHex } from "./color.js";
import { borderSegments, foreignCoastLines, hillShade, provinceColors } from "./world/borders.js";
import { terrainColors } from "./world/colors.js";
import { computeProvinceLabels } from "./world/labels.js";
import { prepareResources } from "./world/resources.js";

export { WATER, FOREIGN } from "./world/owner.js";
export { applyLens, lensScale, terrainColors, NO_DATA_CSS } from "./world/colors.js";
export { LABEL_FONT, LABEL_SPACING } from "./world/labels.js";
export { RESOURCE_CATEGORY_RANK } from "./world/resources.js";
export { provinceIndex, provinceOutline } from "./world/outline.js";
export { css };

/** world.json's cell arrays in the v2 shape, whatever the file version. */
function cellArrays(world, n) {
  const v2 = Array.isArray(world.water);
  const water = v2 ? world.water : world.terrain.map((t) => V1_TERRAIN[t]?.water || 0);
  const relief = Array.isArray(world.relief) ? world.relief
    : (world.terrain || []).map((t) => V1_TERRAIN[t]?.relief || 0);
  const cover = Array.isArray(world.cover) ? world.cover : new Array(n).fill(0);
  const pct = world.pct && typeof world.pct === "object" ? world.pct : null;
  return { v2, water, relief, cover, pct };
}

const byId = (table) => table.reduce(
  (a, t) => ((a[t.id] = t.color ? parseHex(t.color) : null), a), []);

export function prepareWorld(world, cities, extras = {}) {
  const grid = makeGrid(world.grid);
  const n = grid.size;
  const { owner, elev } = world;
  const { v2, water, relief, cover, pct } = cellArrays(world, n);
  const tables = resolveTables(world.tables);
  const shadeK = hillShade(grid, water, elev);
  const provinceColor = provinceColors(grid, owner, world.provinces.length);
  const { bands, provinceLines, nationLines, coastLines } = borderSegments(grid, owner);
  const foreignCoast = foreignCoastLines(grid, owner);
  const cityByCell = new Map();
  for (const c of cities) {
    if (c.cell != null && !cityByCell.has(c.cell)) {
      cityByCell.set(c.cell, c);
    }
  }

  const prepared = {
    raw: world, version: v2 ? 2 : 1, grid, water, relief, cover, pct, tables, shadeK,
    provinceColor, bands, provinceLines, nationLines, coastLines, foreignCoast, cityByCell,
    coverRGB: null, provinceLabels: null, resources: null, terrainColors: null, colors: null,
    rgb: null, dim: null,
  };
  prepared.coverRGB = byId(tables.cover);
  prepared.waterRGB = byId(tables.water);
  prepared.terrainColors = terrainColors(prepared);
  prepared.provinceLabels = computeProvinceLabels(prepared);
  prepared.resources = prepareResources(extras.resources);
  return prepared;
}

export const isCapital = (city) => !!city.capital;

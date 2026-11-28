// Draws the hex world. Two layers:
//  * drawStatic(): everything that only depends on the view, the lens and toggles (ocean, tiles,
//    biome and relief glyphs, rivers, borders, city tiles, resources, edge fog, province names).
//    main.js renders it into an offscreen cache and blits it.
//  * drawOverlay(): hover and selection, drawn every frame on top (render/map/selection.js).
// `vp` is the static layer's viewport: {x0, y0, x1, y1} in km, `s` = css px per km, `dpr` = device
// pixel ratio. World drawing uses transform dpr·s with the origin at (x0, y0); screen-space drawing
// uses dpr.
//
// The tile ART lives in render/art/: terrain.js (cover + relief glyphs), city.js (city tiles,
// capital landmark) and water.js (ocean texture, foam, lakes, rivers). This file orders the layers;
// render/map/ draws the map furniture (borders, resources, province names, fog, selection).
// web/dev/art.html shows every art piece side by side.
import { OCEAN_DEEP_CSS } from "../terrain.js";
import { drawTerrainGlyphs, GLYPHS_MIN_RPX } from "./art/terrain.js";
import { drawWater, drawRivers } from "./art/water.js";
import { lodFor } from "./art/lod.js";
import { layerStepper } from "./map/layers.js";
import { visibleCells, drawTiles, drawGridLines, drawBandEdge } from "./map/tiles.js";
import { drawBorders, drawEdgeFog } from "./map/borders.js";
import { drawCityTiles } from "./map/cities.js";
import { drawResources } from "./map/resources.js";
import { drawProvinceLabels } from "./map/labels.js";

export const OCEAN_BG = OCEAN_DEEP_CSS;
export { cityIsDot } from "./art/city.js";
export { layerActive, layerError } from "./map/layers.js";
export { hexPath } from "./map/tiles.js";
export {
  RESOURCE_MIN_RPX, resourceIconSize, resourcePredicate, resourceFilterSig,
} from "./map/resources.js";
export { provinceLabelAlpha } from "./map/labels.js";
export { isAnimating, drawOverlay } from "./map/selection.js";
export { warmSprites } from "./map/warm.js";

/**
 * z order of the built-in steps of drawStatic(). A registered static layer
 * (app.registerStaticLayer, passed here as opts.layers) with z between two steps draws after the
 * lower one and before the higher one; a layer whose z equals a step's draws right after that
 * step. Suggested slots:
 *   45  tile improvements under the rivers (farms, terrain decals)
 *   55  roads and railroads (above rivers and borders, below the city tiles)
 *   58  restricted ground / protected land hatching on hexes
 *   65  sites on hexes: ports, airports, forts, wonders, district plaques (above city tiles,
 *       under the fog)
 *   85  trade routes and other long lines over everything on the map (above resources, below
 *       province names)
 *   95  labels above the province names (rarely needed)
 */
export const Z = Object.freeze({
  WATER: 10, LAND: 20, GRID: 30, GLYPHS: 40, RIVERS_BORDERS: 50, CITIES: 60, FOG: 70,
  RESOURCES: 80, LABELS: 90,
});

// The per-render state every step of drawStatic() shares: zoom, visible range and cells, the
// section timer and upTo(z), which draws the registered layers below z.
function staticFrame(ctx, vp, w, opts) {
  const { grid } = w;
  const { s, dpr } = vp;
  const R = grid.R;
  const Rpx = R * s;
  const range = grid.range(vp.x0, vp.y0, vp.x1, vp.y1);
  const worldT = () => {
    ctx.setTransform(dpr * s, 0, 0, dpr * s, -vp.x0 * dpr * s, -vp.y0 * dpr * s);
  };
  const T = opts.timings; // optional {section: ms} for profiling
  let tMark = T ? performance.now() : 0;
  const lap = (name) => {
    if (!T) {
      return;
    }
    const t = performance.now();
    T[name] = (T[name] || 0) + t - tMark;
    tMark = t;
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = OCEAN_BG;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  worldT();
  const cells = visibleCells(grid, range);
  const upTo = layerStepper(ctx, vp, w, opts, { Rpx, cells, range, lap, worldT });
  return {
    grid, s, dpr, R, Rpx, lod: lodFor(Rpx), W: w.raw.width, H: w.raw.height, range, cells,
    lap, upTo,
  };
}

/**
 * Draw the static layer into ctx (see the header for `vp`).
 * opts:
 *   lens            a lenses.json lens or null (terrain)
 *   showResources   draw resource icons
 *   resourceFilter  {types?: Set<typeId>, minValue?: number} | null: only matching resources
 *   selectedCity    the selected city (passed to the city art as `selected`)
 *   edgeFog = true  sea mist beyond the world's edges
 *   labels = true   the big province names
 *   hits            optional object; gets hits.resources = [{item, x, y, r}] (x, y in km, r in px)
 *   timings         optional {section: ms} for profiling (registered layers time as "layer:<id>")
 *   layers          registered static layers ({id, z, draw(ctx, vp, w, o), visible?, minRpx?,
 *                   maxRpx?}, see app.registerStaticLayer in main.js), drawn at their z among the
 *                   steps below (see Z)
 *   app             handed to the layers as o.app
 *   snapshot        true when drawing a share image (layers see o.snapshot)
 *
 * A layer's draw(ctx, vp, w, o) starts in world units (km; o.screen() / o.world() switch
 * transforms) with ctx saved and restored around it. o = {Rpx, s, dpr, lod, lens, selectedCity,
 * showResources, snapshot, app, cells, range, world(), screen(), toScreen(x, y) → css px}. An
 * error is logged once per layer and the layer is skipped.
 */
export function drawStatic(ctx, vp, w, opts) {
  const f = staticFrame(ctx, vp, w, opts);
  const { s, dpr, Rpx, lod, cells, lap, upTo } = f;
  const { r0, r1, c0, c1 } = f.range;
  upTo(Z.WATER);
  // 1. Water tiles, then the water art (texture, per-cell decoration, coast foam).
  drawTiles(ctx, w, cells, s, true);
  drawWater(ctx, vp, w, cells, { Rpx, s, lod });
  lap("water");
  // 2. Land tiles.
  upTo(Z.LAND);
  drawTiles(ctx, w, cells, s, false);
  lap("land");
  if (w.dim) {
    drawBandEdge(ctx, w, r0, r1, c0, c1, s);
  }
  // 3. Hex grid lines once hexes are big enough to read.
  upTo(Z.GRID);
  if (Rpx > 11) {
    drawGridLines(ctx, w, cells, s, Rpx);
  }
  // 4. Biome + relief glyphs (terrain view only, readable sizes only).
  lap("grid");
  upTo(Z.GLYPHS);
  if (!opts.lens && Rpx > GLYPHS_MIN_RPX) {
    drawTerrainGlyphs(ctx, cells, w, { Rpx, s, lod });
  }
  lap("glyphs");
  // 5. Rivers and borders, clipped to the world rectangle.
  upTo(Z.RIVERS_BORDERS);
  drawRiversAndBorders(ctx, w, opts, f);
  // 6. City tiles.
  lap("rivers+borders");
  upTo(Z.CITIES);
  drawCityTiles(ctx, w, Rpx, s, lod, opts.selectedCity || null, vp);
  lap("cities");
  // 7. Sea mist around the edges of the known world.
  upTo(Z.FOG);
  if (opts.edgeFog !== false) {
    drawEdgeFog(ctx, vp, f.W, f.H);
  }
  lap("fog");
  drawScreenSpace(ctx, vp, w, opts, f);
}

// Rivers and borders, clipped to the world rectangle.
function drawRiversAndBorders(ctx, w, opts, f) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, f.W, f.H);
  ctx.clip();
  drawRivers(ctx, w, { s: f.s, Rpx: f.Rpx, lod: f.lod, lens: !!opts.lens });
  drawBorders(ctx, w, f.s, f.Rpx, !!opts.lens);
  ctx.restore();
}

// 8. Screen-space bits: resources, then the big province names.
function drawScreenSpace(ctx, vp, w, opts, f) {
  const { dpr, Rpx, lap, upTo } = f;
  const { r0, r1, c0, c1 } = f.range;
  upTo(Z.RESOURCES);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const placed = opts.showResources && w.resources
    ? drawResources(ctx, vp, w, r0, r1, c0, c1, Rpx, opts.resourceFilter) : [];
  if (opts.hits) {
    opts.hits.resources = placed;
  }
  lap("resources");
  upTo(Z.LABELS);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opts.labels !== false) {
    drawProvinceLabels(ctx, vp, w, Rpx);
  }
  lap("labels");
  upTo(Infinity);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

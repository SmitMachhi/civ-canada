// Water art: the ocean's wave texture, per-cell water decoration (lake colour and depth, shelf,
// crests, glints), the smoothed shore (rounded shoreline, shallows, foam, sand, surf lines, lake
// shore highlight) and rivers (tapered, with banks and a lighter centre line). The flat water tile
// colours come from world.js (w.colors, darker with depth) and are filled by render/map.js; lakes
// are repainted here in one brighter colour (LAKE_RGB) so no per-hex step shows.
//
// Interface (used by render/map.js and web/dev/gallery.js):
//
//   drawWater(ctx, vp, w, cells, {Rpx, s, lod})
//     Everything that goes on top of the water tiles and under the land: soft blending between sea
//     tiles of different depth (so no hex steps show), texture and per-cell glyphs. It also QUEUES
//     the shore pass (drawShore) for the next drawRivers() call on the same world, because the
//     shore must be drawn after the land tiles.
//     ctx    2D context; may be in any transform on entry, is left in the WORLD transform of `vp`
//     vp     static-layer viewport {x0, y0, s, dpr} (km origin of the canvas, css px per km,
//            device px ratio)
//     w      prepared world (needs grid, water[], colors[], raw.elev)
//     cells  iterable of visible cell indices (land cells are ignored)
//   The pieces, for callers that need them separately:
//     drawOceanTexture(ctx, vp, {Rpx}?)
//       screen-space wave pattern anchored to the world (all water)
//     drawWaterGlyphs(ctx, cells, w, opts)
//       per-cell decoration of ocean (1), coast (2) and lake (3) cells: the lake fill and its soft
//       depth, the shelf glow, crests, glints
//     drawShore(ctx, w, cells, {s, Rpx, lod, lens})
//       AFTER the land tiles: the smoothed shoreline (Chaikin through the hex-edge midpoints),
//       shallows, foam, sand and surf; world transform
//     drawRivers(ctx, w, {s, Rpx, lod, lens})
//       world.json rivers, tapered from source to mouth; world transform. Runs a queued drawShore
//       first. map.js draws it after the land and the terrain glyphs, with the borders, clipped to
//       the world.
//     shoreRegions(w) → {water, land}
//       the smoothed regions (Path2D, even-odd), for clipping other layers
//
// LOD: far = colour, texture, smoothed shore, shallows and foam; mid adds the river centre line;
// near adds wave crests and surf lines; close adds a second surf line, glints and lake ripples.
// Everything is deterministic.
//
// Water ids (world.json): 0 land, 1 ocean, 2 coast, 3 lake.
import { lodFor } from "./lod.js";
import { paintShore } from "./water/shore.js";
import { shoreGeom } from "./water/shoreGeom.js";
import { drawOceanTexture, blendWaterTiles } from "./water/ocean.js";
import { drawWaterGlyphs } from "./water/glyphs.js";
import { paintRivers } from "./water/rivers.js";

export { LAKE_RGB, WATER_COAST, WATER_LAKE, WATER_OCEAN } from "./water/ids.js";
export { drawOceanTexture } from "./water/ocean.js";
export { drawWaterGlyphs } from "./water/glyphs.js";
export { strokeSegs } from "./water/rivers.js";

// {w, cells, opts}: queued by drawWater, drawn by the next drawRivers (or drawShore)
let pendingShore = null;

const worldT = (ctx, vp) => ctx.setTransform(
    vp.dpr * vp.s, 0, 0, vp.dpr * vp.s, -vp.x0 * vp.dpr * vp.s, -vp.y0 * vp.dpr * vp.s);

export function drawWater(ctx, vp, w, cells, opts = {}) {
  const s = opts.s ?? vp.s;
  const Rpx = opts.Rpx ?? w.grid.R * s;
  const o = { ...opts, s, Rpx, lod: opts.lod ?? lodFor(Rpx), cells };
  worldT(ctx, vp);
  blendWaterTiles(ctx, w, cells, Rpx);
  drawOceanTexture(ctx, vp, o);
  worldT(ctx, vp);
  drawWaterGlyphs(ctx, cells, w, o);
  pendingShore = { w, cells, opts: o };
}

/**
 * The smoothed shore, drawn AFTER the land tiles (world transform):
 *  1. the corner lobes: where the smooth shoreline cuts into a land hex it is filled with the
 *     neighbouring water colour, and where it cuts into a water hex with the neighbouring land
 *     colour (the hex steps disappear)
 *  2. on the water side (clipped to the smoothed water region): turquoise shallows, a foam rim, a
 *     crisp waterline; lakes get a bright shoreline highlight; near+: broken surf lines parallel
 *     to the shore; close: lake ripples
 *  3. on the land side: a thin sandy beach rim
 * `cells` limits the lobes to those cells (strokes are culled by the view); lens: lobes and a
 * quiet waterline only. map.js does not need to call this: drawWater() queues it and the next
 * drawRivers() for the same world draws it first (rivers then run over it). Calling it yourself
 * (e.g. right after the land tiles) clears the queue.
 */
export function drawShore(ctx, w, cells, opts = {}) {
  pendingShore = null;
  paintShore(ctx, w, cells, opts);
}

/**
 * The smoothed water and land regions as Path2D in world km; fill or clip them with "evenodd".
 * Lets other layers follow the smoothed coast, e.g. ctx.clip(shoreRegions(w).land, "evenodd")
 * around the province border bands.
 */
export function shoreRegions(w) {
  const G = shoreGeom(w);
  return { water: G.waterRegion, land: G.landRegion };
}

/**
 * Older name of the shore pass (it used to stroke the hex edges before the land); same as
 * drawShore().
 */
export const drawCoastFoam = (ctx, w, opts = {}) => drawShore(ctx, w, opts.cells, opts);

export function drawRivers(ctx, w, { s, Rpx, lod, lens = false }) {
  const R = w.grid?.R ?? (Rpx && s ? Rpx / s : 25);
  Rpx = Rpx ?? R * s;
  lod = lod ?? lodFor(Rpx);
  // The shore queued by drawWater() goes first: it must follow the land tiles, and the rivers run
  // over it.
  if (pendingShore && pendingShore.w === w) {
    const q = pendingShore;
    drawShore(ctx, w, q.cells, { ...q.opts, s, Rpx, lod, lens });
  }
  paintRivers(ctx, w, s, Rpx, lod, lens);
}

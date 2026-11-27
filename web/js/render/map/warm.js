// Idle-time sprite warm-up for the next zoom steps (main.js), without drawing anything that shows.
import { drawTerrainGlyphs, GLYPHS_MIN_RPX } from "../art/terrain.js";
import { lodFor } from "../art/lod.js";
import { layerActive, layerError, layerOpts } from "./layers.js";
import { visibleCells } from "./tiles.js";
import { drawCityTiles } from "./cities.js";

/**
 * Warm the sprite caches for a render of `vp` without drawing anything that matters: paints the
 * terrain-glyph and city-tile sprites that drawStatic() would need at vp.s, so the first real
 * render at that zoom is mostly blits. `ctx` should be a small scratch canvas (the sprites are
 * sized from ctx's transform, not its canvas, and every stamp lands off-canvas). opts: {lens,
 * selectedCity, layers, app}: registered layers with a warm(ctx, vp, w, o) get it called (same o
 * as draw(); paint your sprites, stamps may land anywhere). Used by main.js in idle time for the
 * next zoom steps.
 */
export function warmSprites(ctx, vp, w, opts = {}) {
  const { grid } = w;
  const { s, dpr } = vp;
  const Rpx = grid.R * s;
  const lod = lodFor(Rpx);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, -vp.x0 * dpr * s, -vp.y0 * dpr * s);
  if (!opts.lens && Rpx > GLYPHS_MIN_RPX) {
    const range = grid.range(vp.x0, vp.y0, vp.x1, vp.y1);
    drawTerrainGlyphs(ctx, visibleCells(grid, range), w, { Rpx, s, lod });
  }
  drawCityTiles(ctx, w, Rpx, s, lod, opts.selectedCity || null, vp);
  const layers = (opts.layers || [])
    .filter((l) => typeof l.warm === "function" && layerActive(l, Rpx));
  if (layers.length) {
    const range = grid.range(vp.x0, vp.y0, vp.x1, vp.y1);
    const lo = layerOpts(ctx, vp, w, opts, { cells: visibleCells(grid, range), range });
    for (const l of layers) {
      ctx.save();
      lo.world();
      try {
        l.warm(ctx, vp, w, lo);
      } catch (err) {
        layerError(l, "warm", err);
      }
      ctx.restore();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Land-tile art: a painterly texture over the flat tile colours, then per-cell "stamps" for land
// cover (forests, farmland, prairie grass, shrubland, tundra, marsh, suburbs, frost-shattered
// barren rock, ice) and relief (rolling hills, mountain ranges, snowy peaks), combined sensibly
// (forested hills, bare rock ranges...).
//
// Interface (used by render/map.js and web/dev/gallery.js):
//
//   drawTerrainGlyphs(ctx, cells, w, {Rpx, s, lod, bridges})
//     ctx    2D context in WORLD transform (1 unit = 1 km; s css px per km already applied, dpr
//            included)
//     cells  iterable of cell indices to decorate (water cells are skipped; pass every visible
//            cell)
//     w      prepared world (world.js prepareWorld) or anything with the same fields:
//              grid {R, cols, rows, size, cx(i), cy(i), corners, neighbour(i, d)}, cover[],
//              relief[], water[], pct? {forest[], ...}, raw.elev[], raw.owner[], raw.margin,
//              raw.projection?, cityByCell: Map<cell, city>, coverRGB? [id] → [r, g, b]
//     Rpx    hex radius in css px (grid.R * s)
//     s      css px per km
//     lod    "far" | "mid" | "near" | "close" (render/art/lod.js lodFor(Rpx)); optional
//     bridges  join relief across neighbouring hexes (default: on, except when `cells` is a single
//              cell)
//
//   Cells under a full city tile are skipped (render/art/city.js draws them); a city drawn as a dot
//   keeps its relief. Foreign land (owner -2) is painted at 40% opacity ("fog of war").
//
// How it is drawn (fast enough to re-render the static layer on every zoom settle):
//   1. Texture: one world-anchored repeating pattern per texture family (grass strokes, canopy
//      dapples, shrub dots, tundra mottling, rock speckle, fellfield, marsh streaks, snow), filled
//      through one Path2D of hexes per family.
//   2. Fields: cropland is one world-anchored pattern (fields, furrows, windbreaks), so fields run
//      on across neighbouring hexes. West of ~95.15°W (the prairie survey grid) it is square
//      sections squared to the meridians, rotated per 3° band by the projection's convergence;
//      further east it is an irregular patchwork, each ~280 km region in its own direction.
//   3. Stamps: every piece of art is a sprite (render/art/sprites.js) painted once per (kind,
//      variant, zoom bucket) in "R units" (1 unit = the hex radius) and blitted with drawImage.
//      Ground-level stamps (meadows, tundra, fellfield, marsh pools, centre pivots) go first;
//      upright stamps (trees, shrubs, hills, mountains, houses) are then sorted by their base line
//      so nearer things overlap farther ones, also across cells.
//   Relief is composed per cell, not stamped once: 1–3 jittered, rescaled massifs or mounds, plus
//   "bridge" stamps on the edges shared with neighbours of the same relief so ranges run on across
//   hexes. Wooded hills are earthy mounds strung along the local ridge direction (Appalachian
//   Valley-and-Ridge) with single trees on their crests and flanks; barren ranges are bare grey
//   rock; snow follows the highest sample (elev_max) against a snowline that falls with latitude
//   (terrain/geo.js snowLine). Centre pivots stand on dry cropland only (cover.js).
//   Sprites are never mirrored: the light always comes from the upper left, so variety comes from
//   variants, jitter, scale and composition instead.
//   LOD: far = texture, fields, mountains, hills and one clump per forest; mid = + marsh, suburbs,
//   sparse shrubs, tundra patches and thaw ponds, block-field stones; near = full composition,
//   meadows, tundra hummocks, sorted stone circles; close = denser clusters, farmsteads, flowers,
//   ice-wedge polygons, frost cracks and lichen.
//   Sprite detail (furrows, windows, cattails) also scales with the sprite's pixel size.
//   Everything is deterministic per cell (hash01(cell, salt)), so tiles never shimmer between
//   renders.
//
// Geography: lon/lat come from the world projection (world.json `projection` {min_x, max_y, margin}
// when present, else the constants of the shipped grid). Worlds without one (the dev gallery) get
// the 3,000 m snowline and the irregular field patchwork.
import { lodFor } from "./lod.js";
import { bucketPx, deviceScale, drawSprite, spriteStats } from "./sprites.js";
import { drawFields } from "./terrain/fields.js";
import { planCell } from "./terrain/plan.js";
import { drawTextures } from "./terrain/textures.js";

/** Below this hex radius (css px) no terrain art is drawn at all (map.js checks it too). */
export const GLYPHS_MIN_RPX = 7;

/** Sprite cache counters, for profiling ({count, pixels, hits, misses, painted ms}). */
export const terrainArtStats = spriteStats;

export function drawTerrainGlyphs(ctx, cells, w, { Rpx, s, lod, bridges } = {}) {
  const R = w.grid.R;
  s = s ?? Rpx / R;
  Rpx = Rpx ?? R * s;
  lod = lod ?? lodFor(Rpx);
  const dev = deviceScale(ctx); // device px per km
  const dpr = dev / s || 1;
  const upx = bucketPx(R * dev, { min: 6, max: 256 });
  ctx.save();
  drawTextures(ctx, cells, w, s, dpr, lod, Rpx);
  drawFields(ctx, cells, w, s, dpr, lod, Rpx);
  const ground = [], upright = [];
  // Bridges join relief across neighbouring hexes; a lone specimen hex (the dev gallery) is drawn
  // without them.
  bridges = bridges ?? !(Array.isArray(cells) && cells.length === 1);
  const env = { w, R, Rpx, lod, upx, bridges, ground: null, upright: null, memo: new Map() };
  const plans = planCache(w, `${lod}|${upx}|${Rpx}|${bridges}`);
  for (const i of cells) {
    let pl = plans.get(i);
    if (!pl) {
      env.ground = [];
      env.upright = [];
      planCell(env, i);
      pl = { g: env.ground.length ? env.ground : NONE, u: env.upright.length ? env.upright : NONE };
      plans.set(i, pl);
    }
    for (const st of pl.g) {
      ground.push(st);
    }
    for (const st of pl.u) {
      upright.push(st);
    }
  }
  upright.sort((a, b) => a.z - b.z);
  paintStamps(ctx, ground, upright, visibleBounds(ctx));
  ctx.restore();
}

// Stamps wholly outside the canvas are skipped (the visible range includes a margin of cells).
function paintStamps(ctx, ground, upright, vis) {
  let alpha = -1;
  for (const list of [ground, upright]) {
    for (const st of list) {
      const spr = st.spr, x0 = st.x + spr.x0 * st.k, y0 = st.y + spr.y0 * st.k;
      const x1 = x0 + spr.w * st.k, y1 = y0 + spr.h * st.k;
      if (vis && (x0 > vis.x1 || y0 > vis.y1 || x1 < vis.x0 || y1 < vis.y0)) {
        continue;
      }
      if (st.a !== alpha) {
        ctx.globalAlpha = alpha = st.a;
      }
      drawSprite(ctx, spr, st.x, st.y, st.k);
    }
  }
}

// Per-cell stamp plans depend only on the world, the cell and the zoom (lod, sprite bucket, Rpx for
// city tiles), so while the map pans at one zoom the static layer re-renders without re-planning
// the cells it has seen. A few zooms are kept (main.js warms sprites for the next zoom steps in
// idle time, which plans those too), least recently used first out, each capped at PLAN_CACHE_CELLS
// cells. Plans hold their sprites, so a palette change that clears the sprite cache (sprites.js
// clearSprites, unused today) would also need to clear this one.
const NONE = [];

const PLAN_CACHE_ZOOMS = 3, PLAN_CACHE_CELLS = 40000;

const planCaches = new WeakMap(); // world → Map<zoom key, Map<cell, {g, u}>> (Map order = recency)

function planCache(w, key) {
  let byKey = planCaches.get(w);
  if (!byKey) {
    planCaches.set(w, (byKey = new Map()));
  }
  let map = byKey.get(key);
  if (map) {
    byKey.delete(key);
  }
  if (!map || map.size > PLAN_CACHE_CELLS) {
    map = new Map();
  }
  byKey.set(key, map);
  while (byKey.size > PLAN_CACHE_ZOOMS) {
    byKey.delete(byKey.keys().next().value);
  }
  return map;
}

/**
 * The canvas rectangle in ctx user units ({x0, y0, x1, y1}), or null when it cannot be worked out.
 */
function visibleBounds(ctx) {
  const cv = ctx.canvas;
  if (!cv || !(cv.width > 0) || !(cv.height > 0)) {
    return null;
  }
  const m = ctx.getTransform();
  if (!m.is2D || m.b || m.c) {
    return null; // only plain scale + translate (the world transform)
  }
  const inv = m.inverse();
  if (!Number.isFinite(inv.a) || !Number.isFinite(inv.d)) {
    return null;
  }
  const p = inv.transformPoint({ x: 0, y: 0 });
  const q = inv.transformPoint({ x: cv.width, y: cv.height });
  return {
    x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y),
    x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y),
  };
}

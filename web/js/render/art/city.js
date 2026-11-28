// City-tile art: the city-centre hex (a village, or a pseudo-isometric street grid that grows from
// a small town into a dense skyline), a city's signature landmark, the small marker used for
// cities when hexes are too small for a tile, and the suburban-fringe art that terrain.js can stamp
// on urban cells.
//
// Interface (used by render/map.js, render/art/terrain.js and web/dev/gallery.js):
//
//   cityTileVisible(city, Rpx) → bool
//     is the city drawn at all at this zoom (small towns vanish zoomed out)
//   cityIsDot(city, Rpx) → bool       drawn as a dot (true) or as a full tile (false)
//   cityClass(population) → {id, ...} size class: village, town, city, metropolis, megalopolis
//   metroSpill(w) → Map(cell → pseudo-city)
//     urban neighbours of 1.5M+ metros drawn as smaller city tiles (map.js); terrain.js leaves
//     them bare like real city cells
//   drawCityTile(ctx, city, x, y, R, {Rpx, s, lod, selected, provinceColor, seed})
//     ctx        2D context in WORLD transform (km; s css px per km applied)
//     city       a cities.json record (uses population, capital/id via world.js isCapital)
//     x, y, R    hex centre and radius in km
//     Rpx        hex radius in css px; s css px per km; lod "far"|"mid"|"near"|"close" (optional)
//     selected   true for the selected city; the selection ring itself is drawn by render/map.js
//                drawOverlay
//     provinceColor [r, g, b] of the owning province (rim, accent roofs, crowns, steeples, water
//                towers, dot)
//     seed       per-city integer for deterministic variation (map.js passes city.cell)
//   Draws a dot or a tile according to cityIsDot(); the caller checks cityTileVisible() first.
//   SUBURB_ART = {ground, build}: sprite definitions {box, paint(g, upx, v, kind)} in R units
//     (1 unit = the hex radius, kind "" or "small"), the same shape as terrain.js SPRITES entries:
//     ground = lawn, cul-de-sac roads, a parking lot or a school field; build = rows of houses,
//     tree clumps, a strip mall or a school.
//
// How a city tile is made:
//   village      6-10 houses along one or two country roads, a church with a steeple or a water
//                tower, garden trees and a few crop fields around it, straight on the terrain (no
//                paving), within ~45% of the hex.
//   town+        the hex gets a lawn base; the built-up area is a paved pad (an asphalt street grid
//                with a lighter kerb and a short soft feather) made of iso blocks packed edge to
//                edge. Each block has a sidewalk and becomes: core (a podium filling the block with
//                one or two towers), mid-rise (1, 2 or 4 parcels of packed buildings), residential
//                (a lawn block with houses at its corners and a tree), a park (paths, trees, a
//                pond), a plaza (fountain) or a civic church. Bigger classes have smaller blocks, a
//                bigger pad and taller towers; outside the pad the hex has scattered houses and
//                trees.
//   Buildings are boxes with a lit top, a half-lit south-west face and a shaded south-east face
//   (light from the upper left), cast shadows to the lower right (one fill, so overlaps don't
//   darken twice), gable roofs, set-backs, crowns in the province colour, a spire on the tallest
//   tower, windows at close zoom. A city named in landmarks.json `signatures` gets its landmark on
//   the tile (city/signature.js): Ottawa Parliament Hill, Toronto the CN Tower, Québec the
//   Château Frontenac.
//
// Every tile is painted once into an offscreen sprite keyed by (city seed, class, colour, landmark,
// zoom bucket, device scale) and blitted with drawImage afterwards; an LRU with a pixel budget
// bounds the memory. Close-zoom tiles (over 220 device px of hex radius) have their own smaller
// LRU; past 480 px they are painted directly.
import { isCapital } from "../../world.js";
import { lodFor } from "./lod.js";
import { cityClass, cityIsDot } from "./city/size.js";
import {
  BIG_KEEP_MS, MAX_BIG_RPX, MAX_SPRITE_RPX, SX, SY0, SY1, bigSpriteCache, bucket, getSprite,
  spriteCache,
} from "./city/spriteCache.js";
import { signatureId } from "./city/signature.js";
import { paintTile } from "./city/tile.js";

export { setCitySignatures } from "./city/signature.js";
export { CITY_CLASSES, cityClass, cityIsDot, cityTileVisible, metroSpill } from "./city/size.js";
export { clearCitySprites } from "./city/spriteCache.js";
export { SUBURB_ART } from "./city/suburb.js";

export function drawCityTile(ctx, city, x, y, R, opts = {}) {
  const { Rpx = R, s = 1, provinceColor = [200, 200, 200] } = opts;
  const seed = opts.seed ?? city.cell ?? 0;
  const col = provinceColor;
  if (cityIsDot(city, Rpx)) {
    const capital = isCapital(city), population = city.population;
    drawCityDot(ctx, x, y, R, { Rpx, s, capital, population });
    return;
  }
  const lod = opts.lod ?? lodFor(Rpx);
  const detail = lod === "close" ? 2 : lod === "near" ? 1 : 0;
  const sig = signatureId(city);
  const RpxB = bucket(Rpx, 4); // layout zoom bucket (css px)
  const m = ctx.getTransform ? ctx.getTransform() : null;
  const kDev = m && m.a > 0 ? m.a : s; // device px per km
  const kB = bucket(kDev, 6); // ≤ 12% downscale when blitted
  const flat = m && !m.b && !m.c;
  const isBig = !flat || R * kB > MAX_SPRITE_RPX;
  // Big tiles are painted directly or into the small big-sprite cache: skip one that lands wholly
  // off the canvas (the caller's margin around the viewport, and warmSprites' tiny scratch
  // canvas, where every stamp is off-canvas), so it neither costs a paint nor pushes the visible
  // tiles out of the cache.
  if (isBig && ctx.canvas && flat && offCanvas(ctx.canvas, m, x, y, R)) {
    return;
  }
  // Big sprites are painted at the exact device scale (no bucket, so they match a direct paint);
  // they are only reused while panning at one zoom, which is when the static layer re-renders the
  // most.
  const kS = isBig ? kDev : kB;
  let sp = null;
  if (flat && R * kS <= MAX_BIG_RPX) {
    const key = `${seed}|${cityClass(city.population).id}|${col.join(",")}|${sig || 0}`
      + `|${RpxB.toFixed(3)}|${detail}|${kS.toFixed(4)}|${R}`;
    const paint = (g, k) => paintTile(g, city, R, RpxB, k, detail, col, seed, sig);
    sp = isBig ? getSprite(bigSpriteCache, key, kS, R, paint, BIG_KEEP_MS)
      : getSprite(spriteCache, key, kS, R, paint);
  }
  if (!sp) {
    ctx.save();
    ctx.translate(x, y);
    paintTile(ctx, city, R, RpxB, kDev, detail, col, seed, sig);
    ctx.restore();
    return;
  }
  blitSprite(ctx, m, sp, x, y, R);
}

/**
 * Snap the sprite's corner to a device pixel; it is drawn at its own resolution or a hair
 * smaller.
 */
function blitSprite(ctx, m, sp, x, y, R) {
  const x0 = x - SX * R, y0 = y - SY0 * R;
  const dx = (Math.round(m.a * x0 + m.e) - m.e) / m.a;
  const dy = (Math.round(m.d * y0 + m.f) - m.f) / m.d;
  ctx.drawImage(sp.cv, dx, dy, sp.cv.width / sp.k, sp.cv.height / sp.k);
}

/** True when a tile's sprite box around (x, y) lands wholly off the canvas under transform m. */
function offCanvas(cvs, m, x, y, R) {
  const ax = m.a * (x - SX * R) + m.e, bx = m.a * (x + SX * R) + m.e;
  const ay = m.d * (y - SY0 * R) + m.f, by = m.d * (y + SY1 * R) + m.f;
  return Math.max(ax, bx) < 0 || Math.min(ax, bx) > cvs.width
    || Math.max(ay, by) < 0 || Math.min(ay, by) > cvs.height;
}

/**
 * The marker used for a city at small zoom: a neutral cream-and-bronze disc on a dark rim (so dots
 * never read as province-coloured confetti or as resources), ringed for big cities; a gold star for
 * the capital.
 */
export function drawCityDot(ctx, x, y, R, { Rpx, s, capital = false, population = 0 }) {
  const big = population >= 1.5e6;
  const r = Math.max((big ? 2.8 : 2.1) / s, R * (Rpx < 9 ? (big ? 0.34 : 0.27) : 0.19));
  ctx.beginPath();
  ctx.arc(x + 0.6 / s, y + 0.9 / s, r * 1.1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, "#fff6dc");
  gr.addColorStop(0.6, "#e6d2a2");
  gr.addColorStop(1, "#a9844a");
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.strokeStyle = "rgba(28,20,10,.9)";
  ctx.lineWidth = 1 / s;
  ctx.stroke();
  if (big) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(70,50,22,.75)";
    ctx.fill();
  }
  if (capital) {
    drawCapitalLandmark(ctx, x, y - r * 0.05, r * 4.2, { s });
  }
}

/**
 * The capital marker used with dots: a small gold star (the full tile has Parliament Hill
 * instead).
 */
export function drawCapitalLandmark(ctx, x, y, R, { s = 1 } = {}) {
  ctx.beginPath();
  star(ctx, x, y, Math.max(R * 0.2, 3.2 / s));
  ctx.fillStyle = "#ffe08a";
  ctx.fill();
  ctx.strokeStyle = "rgba(60,40,0,.85)";
  ctx.lineWidth = 1 / s;
  ctx.stroke();
}

function star(ctx, x, y, r) {
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (k) {
      ctx.lineTo(px, py);
    } else {
      ctx.moveTo(px, py);
    }
  }
  ctx.closePath();
}

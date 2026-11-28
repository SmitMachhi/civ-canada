// The landscape scene: a synthetic world drawn by render/map.js drawStatic, as the app draws the
// real one.
import { applyLens, prepareWorld } from "../../js/world.js";
import { COVER } from "../../js/terrain.js";
import { drawStatic } from "../../js/render/map.js";
import { synthWorld } from "./synth.js";
import { DPR, R, TIERS, makeCanvas, opts, section, tierBlock, tierName } from "./ui.js";

const COLS = 26, ROWS = 16;
const at = (r, c) => r * COLS + c;
const CITY_CELLS = new Map([[at(11, 8), 5.2e6], [at(8, 14), 3.1e5], [at(12, 19), 6.3e6],
  [at(4, 9), 7e4]]);
const CITY_NAMES = ["Harbour City", "Midtown", "Capital", "Pinefield"];
const LAKE = new Set([at(6, 10), at(6, 11), at(7, 10), at(5, 11)]);
const URBAN = new Set([at(10, 8), at(11, 7), at(11, 9), at(12, 8), at(12, 7), at(11, 19),
  at(12, 20)]);

/**
 * West to east: ocean, coast, marsh, cropland, shrubland, forest, grassland, dry shrubland,
 * foothills, mountains and peaks; tundra along the north edge, foreign land along the south.
 */
function sceneCell(c, r) {
  const i = at(r, c);
  if (c <= 3) {
    return { owner: -1, water: 1, elev: -3600 + c * 900 };
  }
  if (c === 4 || (c === 5 && (r < 4 || r > 13))) {
    return { owner: -1, water: 2, elev: -60 };
  }
  if (r === ROWS - 1) {
    return { owner: -2, cover: 0, relief: c > 20 ? 2 : 0, elev: 300 };
  }
  if (LAKE.has(i)) {
    return { owner: 0, water: 3, elev: -20 };
  }
  const base = { owner: c < 16 ? 0 : 1, relief: 0, elev: 200 + c * 40 };
  return landCell(c, r, i, base);
}

// A land cell by its band: tundra along the north edge, then west to east.
function landCell(c, r, i, base) {
  if (r <= 1 && c <= 21) {
    return { ...base, cover: COVER.TUNDRA, pct: { tundra: 80 }, relief: (c + r) % 4 ? 0 : 1 };
  }
  if (URBAN.has(i)) {
    return { ...base, cover: COVER.URBAN, pct: { developed: 70, grass: 20 } };
  }
  if (CITY_CELLS.has(i)) {
    return { ...base, cover: COVER.URBAN, pct: { developed: 80 } };
  }
  if (c <= 6) {
    return { ...base, cover: COVER.WETLAND, pct: { wetland: 70, forest: 20 } };
  }
  if (c <= 8) {
    return { ...base, cover: COVER.CROP, pct: { crop: 80 } };
  }
  if (c === 9) {
    return { ...base, cover: COVER.SCRUB, pct: { shrub: 70, forest: 20 } };
  }
  if (c <= 11) {
    return { ...base, cover: r % 3 ? COVER.DECIDUOUS : COVER.MIXED, pct: { forest: 85 } };
  }
  if (c <= 13) {
    return { ...base, cover: COVER.GRASS, pct: { grass: 80 } };
  }
  if (c <= 15) {
    return { ...base, cover: COVER.SCRUB, pct: { shrub: 80 }, elev: 900 };
  }
  if (c <= 17) {
    const cover = r % 4 ? COVER.SCRUB : COVER.BARREN;
    return { ...base, cover, pct: { shrub: 50 }, relief: r % 2, elev: 1200 };
  }
  if (c <= 21) {
    const relief = c >= 20 ? 1 : 0, elev = 1400 + (c - 18) * 200;
    return { ...base, cover: COVER.EVERGREEN, pct: { forest: 85 }, relief, elev };
  }
  if (c <= 23) {
    return { ...base, cover: COVER.EVERGREEN, pct: { forest: 50 }, relief: 2, elev: 2300 };
  }
  return { ...base, cover: r < 8 ? COVER.ICE : COVER.BARREN, relief: 3, elev: 3400 };
}

export function sceneWorld() {
  const world = synthWorld(COLS, ROWS, sceneCell);
  const W = Math.sqrt(3) * R, H = 1.5 * R;
  const pt = (c, r) => [W * (c + 0.5 * (r & 1)), H * r];
  const path = (...p) => p.flatMap(([c, r]) => pt(c, r));
  world.rivers = [
    {
      name: "Big River", rank: 2,
      pts: path([22.6, 2], [20, 4.2], [17, 5.6], [14, 6.4], [11.5, 6.4]),
    },
    { name: "Outflow", rank: 3, pts: path([10, 7.4], [8.4, 8.8], [6.5, 9.4], [4.6, 9.8]) },
    { name: "Creek", rank: 6, pts: path([16.4, 12.6], [14, 11], [13, 8.6]) },
  ];
  const cities = [...CITY_CELLS].map(([cell, population], k) => ({
    id: `9000${k}`, name: CITY_NAMES[k], cell, population, capital: k === 2,
    signature: k === 2 ? "parliamentHill" : null,
  }));
  const w = prepareWorld(world, cities);
  applyLens(w, null);
  return w;
}

export function renderScene() {
  const sec = section("scene", "Landscape",
      "A synthetic map drawn by <code>render/map.js drawStatic()</code> exactly as the app draws "
      + "the real one: ocean, coast, a lake, rivers, two provinces with their border bands, "
      + "tundra in the north, foreign land in the south, urban fringe and four cities (one is "
      + "the capital). Edge fog is off.");
  const w = sceneWorld();
  const W = w.raw.width, H = w.raw.height;
  for (const Rpx of TIERS) {
    const s = Rpx / R;
    // The close tier shows the middle of the scene only.
    const crop = Rpx >= 44 ? { x0: W * 0.18, y0: H * 0.18, x1: W * 0.68, y1: H * 0.92 }
      : { x0: 0, y0: 0, x1: W, y1: H };
    const cssW = Math.ceil((crop.x1 - crop.x0) * s), cssH = Math.ceil((crop.y1 - crop.y0) * s);
    const note = Rpx >= 44 ? "centre crop" : "";
    const ctx = makeCanvas(tierBlock(sec, tierName(Rpx), note), cssW, cssH);
    const vp = { ...crop, s, dpr: DPR, cssW, cssH };
    drawStatic(ctx, vp, w, { lens: null, showResources: false, edgeFog: false, labels: true });
    if (opts.outline) {
      outlineCells(ctx, w, crop, s);
    }
  }
}

function outlineCells(ctx, w, crop, s) {
  const { grid } = w;
  ctx.setTransform(DPR * s, 0, 0, DPR * s, -crop.x0 * DPR * s, -crop.y0 * DPR * s);
  ctx.beginPath();
  for (let i = 0; i < grid.size; i++) {
    const x = grid.cx(i), y = grid.cy(i);
    ctx.moveTo(x + grid.corners[0][0], y + grid.corners[0][1]);
    for (let k = 1; k < 6; k++) {
      ctx.lineTo(x + grid.corners[k][0], y + grid.corners[k][1]);
    }
    ctx.closePath();
  }
  ctx.strokeStyle = "rgba(255,240,200,.35)";
  ctx.lineWidth = 1 / s;
  ctx.stroke();
}

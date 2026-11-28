// Water tiles with their texture and glyphs, and rivers by rank.
import { applyLens, prepareWorld, terrainColors } from "../../js/world.js";
import { COVER } from "../../js/terrain.js";
import { drawOceanTexture, drawRivers, drawWaterGlyphs } from "../../js/render/art/water.js";
import { lodFor } from "../../js/render/art/lod.js";
import { synthWorld } from "./synth.js";
import {
  DPR, R, TIERS, dimColor, hexPathAt, makeCanvas, opts, section, text, tierBlock, tierName,
  worldAt,
} from "./ui.js";

const KINDS = [
  { name: "Deep ocean", water: 1, elev: -4000 }, { name: "Ocean", water: 1, elev: -900 },
  { name: "Coast", water: 2, elev: -60 }, { name: "Lake", water: 3, elev: -20 },
  { name: "Land", water: 0, elev: 200 },
];
const RANKS = [1, 3, 5, 8];

export function renderWater() {
  const sec = section("water", "Water",
      "Water tiles (deep ocean, ocean, coast, lake) with the wave texture and "
      + "<code>drawWaterGlyphs()</code> from <code>render/art/water.js</code>, and rivers by rank "
      + "(1 = biggest) over land. Coast foam is visible in the landscape above.");
  const world = synthWorld(KINDS.length, 1, (c) => {
    const k = KINDS[c];
    if (k.water) {
      return { owner: -1, water: k.water, elev: k.elev };
    }
    return { owner: 0, cover: COVER.GRASS, elev: k.elev, pct: { grass: 80 } };
  }, { provinces: 1 });
  const w = prepareWorld(world, []);
  w.shadeK.fill(0);
  w.terrainColors = terrainColors(w);
  applyLens(w, null);
  for (const Rpx of TIERS) {
    const colW = Math.max(Math.sqrt(3) * Rpx + 30, 100), rowH = Math.max(2 * Rpx + 26, 50);
    const riverW = Math.max(240, 8 * Rpx);
    const cssW = colW * KINDS.length + riverW + 30;
    const ctx = makeCanvas(tierBlock(sec, tierName(Rpx)), cssW, rowH + 26);
    KINDS.forEach((k, c) => drawKind(ctx, w, Rpx, k, c, colW * (c + 0.5), 22 + rowH / 2));
    const x0 = colW * KINDS.length + 20;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = w.colors[KINDS.length - 1];
    ctx.fillRect(x0, 22, riverW, rowH);
    text(ctx, "Rivers, rank 1 · 3 · 5 · 8", x0 + riverW / 2, 10, { color: dimColor() });
    drawRiverStrip(ctx, Rpx, x0, 22, riverW, rowH);
  }
}

/** Water kind k in hex i = c, centred at css (px, py). */
function drawKind(ctx, w, Rpx, k, i, px, py) {
  const { grid } = w, s = Rpx / R;
  text(ctx, k.name, px, 10, { color: dimColor() });
  worldAt(ctx, px, py, grid.cx(i), grid.cy(i), s);
  hexPathAt(ctx, grid, i);
  ctx.fillStyle = w.colors[i];
  ctx.fill();
  if (k.water) {
    ctx.save();
    ctx.clip();
    // The texture is screen-space: give it a viewport whose origin puts this hex where it is on
    // the canvas.
    drawOceanTexture(ctx, { x0: grid.cx(i) - px / s, y0: grid.cy(i) - py / s, s, dpr: DPR });
    ctx.restore();
    worldAt(ctx, px, py, grid.cx(i), grid.cy(i), s);
    drawWaterGlyphs(ctx, [i], w, { Rpx, s, lod: lodFor(Rpx) });
  }
  if (opts.outline) {
    worldAt(ctx, px, py, grid.cx(i), grid.cy(i), s);
    hexPathAt(ctx, grid, i);
    ctx.strokeStyle = "rgba(255,240,200,.5)";
    ctx.lineWidth = 1 / s;
    ctx.stroke();
  }
}

/** Rivers of each rank as gentle waves across a land strip (css box x0, y0, width, h). */
function drawRiverStrip(ctx, Rpx, x0, y0, width, h) {
  const s = Rpx / R;
  const rivers = RANKS.map((rank, k) => {
    const ry = (y0 + (h * (k + 0.6)) / (RANKS.length + 0.2)) / s;
    const pts = [];
    for (let t = 0; t <= 12; t++) {
      const x = (x0 + 6 + (t / 12) * (width - 12)) / s;
      pts.push(x, ry + (Math.sin(t * 0.9 + k) * (h * 0.06)) / s);
    }
    return { name: `rank ${rank}`, rank, pts };
  });
  ctx.setTransform(DPR * s, 0, 0, DPR * s, 0, 0);
  drawRivers(ctx, { raw: { rivers } }, { s, Rpx, lod: lodFor(Rpx), lens: false });
}

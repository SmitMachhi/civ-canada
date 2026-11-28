// Terrain specimens: every land cover × relief, drawn by render/art/terrain.js at four zoom tiers.
import { applyLens, prepareWorld, terrainColors } from "../../js/world.js";
import { resolveTables } from "../../js/terrain.js";
import { drawTerrainGlyphs, GLYPHS_MIN_RPX } from "../../js/render/art/terrain.js";
import { lodFor } from "../../js/render/art/lod.js";
import { PCT_KEY, synthWorld } from "./synth.js";
import {
  R, TIERS, dimColor, hexPathAt, makeCanvas, opts, section, text, tierBlock, tierName, worldAt,
} from "./ui.js";

// Columns: the Canadian cover ids (6, pasture, is retired), then foreign land.
const COVERS = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, "foreign"];
const ROWS = [
  { name: "Flat", relief: 0 }, { name: "Hills", relief: 1 }, { name: "Mountains", relief: 2 },
  { name: "Peaks", relief: 3 }, { name: "Flat, 35% forest", relief: 0, forest: 35 },
  { name: "Hills, 35% forest", relief: 1, forest: 35 },
];
const RELIEF_ELEV = [250, 650, 1900, 3200];
// Specimen grid (css px): the left label column and the header row.
const LEFT = 120, TOP = 40;

export function renderTerrain() {
  const sec = section("terrain", "Terrain: cover × relief",
      "Each hex: the tile colour from world.js, then <code>drawTerrainGlyphs()</code> from "
      + "<code>render/art/terrain.js</code>. Columns are the land-cover ids of world.json (the "
      + "last one is foreign land, painted as fog of war); rows are relief, plus flat and hilly "
      + "cells that are 35% forest. Hex shading is switched off so every specimen is lit the "
      + "same.");
  const w = specimenWorld();
  for (const Rpx of TIERS) {
    drawTier(sec, w, Rpx);
  }
}

function specimenWorld() {
  const world = synthWorld(COVERS.length, ROWS.length, (c, r) => {
    const cv = COVERS[c], rs = ROWS[r], elev = RELIEF_ELEV[rs.relief];
    if (cv === "foreign") {
      return { owner: -2, cover: 0, relief: rs.relief, elev };
    }
    const key = PCT_KEY[cv], pct = {};
    if (key) {
      pct[key] = rs.forest ? 55 : 85;
    }
    if (rs.forest) {
      pct.forest = key === "forest" ? 90 : rs.forest;
    }
    return { owner: 0, cover: cv, relief: rs.relief, elev, pct };
  });
  const w = prepareWorld(world, []);
  w.shadeK.fill(0); // even lighting for specimens
  w.terrainColors = terrainColors(w);
  applyLens(w, null);
  return w;
}

function coverLines(cv, tables) {
  const name = cv === "foreign" ? "Foreign land" : tables.cover.find((t) => t.id === cv).name;
  const words = name.split(" ");
  const half = Math.ceil(words.length / 2);
  if (words.length < 2 || name.length <= 12) {
    return [name];
  }
  return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
}

function drawTier(sec, w, Rpx) {
  const { grid } = w, s = Rpx / R, tables = resolveTables(null);
  const colW = Math.max(Math.sqrt(3) * Rpx + 26, 92), rowH = Math.max(2 * Rpx + 26, 44);
  const cssW = LEFT + colW * COVERS.length + 10, cssH = TOP + rowH * ROWS.length + 8;
  const note = Rpx <= GLYPHS_MIN_RPX ? "glyphs are off at this size (flat colour only)" : "";
  const ctx = makeCanvas(tierBlock(sec, tierName(Rpx), note), cssW, cssH);
  COVERS.forEach((cv, c) => {
    coverLines(cv, tables).forEach((ln, k) => text(ctx, ln, LEFT + colW * (c + 0.5), 12 + k * 13));
  });
  ROWS.forEach((rs, r) => {
    text(ctx, rs.name, 8, TOP + rowH * (r + 0.5), { align: "left", color: dimColor() });
    COVERS.forEach((_, c) => {
      const i = r * grid.cols + c;
      worldAt(ctx, LEFT + colW * (c + 0.5), TOP + rowH * (r + 0.5), grid.cx(i), grid.cy(i), s);
      hexPathAt(ctx, grid, i);
      ctx.fillStyle = w.colors[i];
      ctx.fill();
      if (opts.outline || Rpx > 11) {
        ctx.strokeStyle = opts.outline ? "rgba(255,240,200,.5)" : "rgba(0,0,0,.14)";
        ctx.lineWidth = 1 / s;
        ctx.stroke();
      }
      if (Rpx > GLYPHS_MIN_RPX) {
        drawTerrainGlyphs(ctx, [i], w, { Rpx, s, lod: lodFor(Rpx) });
      }
    });
  });
}

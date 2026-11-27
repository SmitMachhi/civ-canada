// Per-cell water decoration: the lake fill and its soft depth, the shelf glow, wave crests, glints.
import { hash01 } from "../../../hex.js";
import { atLeast, lodFor } from "../lod.js";
import { bucketPx, deviceScale, drawSprite, getSprite } from "../sprites.js";
import { LAKE_CSS, WATER_COAST, WATER_LAKE, WATER_OCEAN } from "./ids.js";
import { patterns } from "./ocean.js";
import { shoreInfo } from "./depth.js";

/**
 * Per-cell decoration of water cells (world transform):
 *   lakes    one bright lake colour (LAKE_RGB), softly deeper (darker) away from the shore
 *   shelf    a soft pale glow where the coastal shelf (2) meets open ocean (1)
 *   crests   (near+) small wave crests on open water, a pale crest over a dark trough
 *   glints   (close) sun glints on oceans and lakes
 */
export function drawWaterGlyphs(ctx, cells, w, opts = {}) {
  const R = w.grid.R;
  const s = opts.s ?? 1;
  const Rpx = opts.Rpx ?? R * s;
  const lod = opts.lod ?? lodFor(Rpx);
  const px = (v) => v / s; // css px → km
  const close = lod === "close";
  const P = waterPaths(cells, w, lod, px);
  if (P.nLake) paintLakes(ctx, P.lakes, Rpx);
  if (P.deep.length) {
    const spr = blobSprite(R * deviceScale(ctx));
    for (let k = 0; k < P.deep.length; k += 3) {
      ctx.globalAlpha = P.deep[k + 2];
      drawSprite(ctx, spr, P.deep[k], P.deep[k + 1], R);
    }
    ctx.globalAlpha = 1;
  }
  if (P.nShelf) {
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(110,185,220,.06)";
    ctx.lineWidth = R * 0.55;
    ctx.stroke(P.shelf);
    ctx.strokeStyle = "rgba(130,200,230,.06)";
    ctx.lineWidth = R * 0.25;
    ctx.stroke(P.shelf);
  }
  if (P.nCrest) paintCrests(ctx, P.crests, Math.min(px(close ? 1.5 : 1.15), R * 0.04), px);
  if (P.nGlint) {
    ctx.fillStyle = "rgba(240,250,255,.75)";
    ctx.fill(P.glints);
  }
}

/** The paths of every visible water cell's lake, shelf, crests and glints, and the lake depth. */
function waterPaths(cells, w, lod, px) {
  const { grid, water } = w;
  const { dist } = shoreInfo(w);
  const P = {
    lakes: new Path2D(), shelf: new Path2D(), crests: new Path2D(), glints: new Path2D(),
    deep: [], // [x, y, alpha] soft depth blobs in lakes
    nLake: 0, nShelf: 0, nCrest: 0, nGlint: 0,
  };
  const drawn = cells instanceof Set ? cells : new Set(cells);
  const near = atLeast(lod, "near"), close = lod === "close";
  for (const i of cells) {
    const wt = water[i];
    if (!wt) continue;
    const x = grid.cx(i), y = grid.cy(i);
    if (wt === WATER_LAKE) addLake(P, grid, i, x, y, dist[i]);
    if (wt === WATER_COAST) addShelf(P, w, i, x, y, drawn);
    if (near && dist[i] >= 2) addCrests(P, grid.R, i, x, y, wt, close);
    const glint = close && hash01(i, 350) < (wt === WATER_LAKE ? 0.22 : 0.1);
    if (glint) addGlint(P, grid.R, i, x, y, px);
  }
  return P;
}

/**
 * One colour for the whole lake (grown a little so no seam shows), darker toward the middle by soft
 * blobs.
 */
function addLake(P, grid, i, x, y, d) {
  const K = grid.corners;
  P.lakes.moveTo(x + K[0][0] * 1.03, y + K[0][1] * 1.03);
  for (let k = 1; k < 6; k++) P.lakes.lineTo(x + K[k][0] * 1.03, y + K[k][1] * 1.03);
  P.lakes.closePath();
  P.nLake++;
  if (d >= 2) P.deep.push(x, y, d >= 3 ? 0.22 : 0.13);
}

function addShelf(P, w, i, x, y, drawn) {
  const { grid, water } = w;
  const K = grid.corners;
  for (let d = 0; d < 6; d++) {
    const j = grid.neighbour(i, d);
    if (j < 0 || water[j] !== WATER_OCEAN) continue;
    if (!drawn.has(j)) continue; // the glow spills onto that neighbour: only where it is drawn too
    P.shelf.moveTo(x + K[d][0], y + K[d][1]);
    P.shelf.lineTo(x + K[(d + 1) % 6][0], y + K[(d + 1) % 6][1]);
    P.nShelf++;
  }
}

function addCrests(P, R, i, x, y, wt, close) {
  const crests = P.crests;
  const nC = close ? (hash01(i, 301) < 0.3 ? 2 : 1) : 1;
  const p = close ? 0.62 : 0.42;
  for (let k = 0; k < nC; k++) {
    if (hash01(i, 302 + k) > p) continue;
    const cx = x + (hash01(i, 310 + k) - 0.5) * R * 1.0;
    const cy = y + (hash01(i, 320 + k) - 0.5) * R * 0.9;
    const wl = R * (wt === WATER_LAKE ? 0.16 : 0.24) * (0.75 + hash01(i, 330 + k) * 0.5);
    if (hash01(i, 340 + k) < 0.5) {
      crests.moveTo(cx - wl / 2, cy + wl * 0.06);
      crests.quadraticCurveTo(cx, cy - wl * 0.28, cx + wl / 2, cy + wl * 0.06);
    } else {
      crests.moveTo(cx - wl / 2, cy);
      crests.quadraticCurveTo(cx - wl / 4, cy - wl * 0.2, cx, cy);
      crests.quadraticCurveTo(cx + wl / 4, cy - wl * 0.2, cx + wl / 2, cy);
    }
    P.nCrest++;
  }
}

/** A four-pointed sparkle. */
function addGlint(P, R, i, x, y, px) {
  const glints = P.glints;
  const gx = x + (hash01(i, 351) - 0.5) * R * 0.9, gy = y + (hash01(i, 352) - 0.5) * R * 0.8;
  const gr = px(2.2 + hash01(i, 353) * 1.6);
  glints.moveTo(gx - gr, gy);
  glints.quadraticCurveTo(gx, gy, gx, gy - gr * 0.7);
  glints.quadraticCurveTo(gx, gy, gx + gr, gy);
  glints.quadraticCurveTo(gx, gy, gx, gy + gr * 0.7);
  glints.quadraticCurveTo(gx, gy, gx - gr, gy);
  P.nGlint++;
}

function paintLakes(ctx, lakes, Rpx) {
  ctx.fillStyle = LAKE_CSS;
  ctx.fill(lakes);
  // The ocean's mottle and waves again over the lakes (they were painted over), a little quieter.
  if (!patterns || patterns.ctx !== ctx) return;
  ctx.save();
  ctx.clip(lakes);
  const m = ctx.getTransform();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = patterns.mottle;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalAlpha = Rpx < 6 ? 0.35 : Rpx < 10 ? 0.45 : 0.6;
  ctx.fillStyle = patterns.waves;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(m);
  ctx.restore();
}

function paintCrests(ctx, crests, lw, px) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  ctx.translate(0, px(1.1));
  ctx.strokeStyle = "rgba(3,20,38,.32)";
  ctx.lineWidth = lw * 1.2;
  ctx.stroke(crests);
  ctx.restore();
  ctx.strokeStyle = "rgba(205,236,252,.42)";
  ctx.lineWidth = lw;
  ctx.stroke(crests);
}

/**
 * A soft round darkening, 1.6 R in radius (in R units), for lake depth. Low resolution is plenty.
 */
function blobSprite(devPerR) {
  const upx = bucketPx(devPerR, { min: 4, max: 48 });
  const box = { x0: -1.6, y0: -1.6, x1: 1.6, y1: 1.6 };
  return getSprite("water:depth-blob", upx, box, (g) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1.6);
    gr.addColorStop(0, "rgba(14,52,96,1)");
    gr.addColorStop(0.45, "rgba(14,52,96,.6)");
    gr.addColorStop(1, "rgba(14,52,96,0)");
    g.fillStyle = gr;
    g.fillRect(-1.6, -1.6, 3.2, 3.2);
  });
}

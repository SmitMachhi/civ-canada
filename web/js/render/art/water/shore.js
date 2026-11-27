// The smoothed shore, drawn after the land tiles: corner lobes in the neighbour's colour, then
// shallows, foam, waterline and surf on the water side, and a sandy rim on the land side.
import { atLeast, lodFor } from "../lod.js";
import { LAKE_CSS, WATER_LAKE } from "./ids.js";
import { visibleRect } from "./rivers.js";
import { A_LAKE, A_VIRTUAL, outside, shoreGeom, traceChunk } from "./shoreGeom.js";

/**
 * The fill used for a water cell's colour next to the shore (lakes use the lake colour, see
 * drawWaterGlyphs).
 */
const waterFill = (w, j) => (w.water[j] === WATER_LAKE ? LAKE_CSS : w.colors[j]);

const allCells = (w) => {
  const out = [];
  for (let i = 0; i < w.grid.size; i++) if (w.water[i]) out.push(i);
  return out;
};

/** The body of water.js drawShore: see there. */
export function paintShore(ctx, w, cells, opts = {}) {
  if (!w.colors) return;
  const R = w.grid.R;
  const s = opts.s ?? 1;
  const Rpx = opts.Rpx ?? R * s;
  const lod = opts.lod ?? lodFor(Rpx);
  const lens = !!opts.lens;
  const G = shoreGeom(w);
  if (!G.loops.length) return;
  cells = cells ?? allCells(w);
  const px = (v) => v / s;
  const near = atLeast(lod, "near"), close = lod === "close";
  // 1. Lobes: wedges (cell centre → shore edge) in the neighbour's colour, clipped to the region
  // they change to.
  if (Rpx >= 4) shoreLobes(ctx, w, cells, G);
  const S = shorePaths(ctx, G, R, near, close, lens);
  if (!S.nSea && !S.nLake) return;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // 2. Water side. Strokes are centred on the shoreline and clipped, so each width shows by half.
  ctx.save();
  ctx.clip(G.waterRegion, "evenodd");
  if (lens) {
    ctx.strokeStyle = "rgba(225,240,245,.45)";
    ctx.lineWidth = px(2.2);
    if (S.nSea) ctx.stroke(S.sea);
    if (S.nLake) ctx.stroke(S.lake);
    ctx.restore();
    return;
  }
  waterSide(ctx, S, R, px, near, close);
  ctx.restore();
  landSide(ctx, G, S, R, px);
}

function shoreLobes(ctx, w, cells, G) {
  const { grid, water } = w;
  const K = grid.corners;
  const toLand = new Map(), toWater = new Map();
  const gr = 1.03;
  const wedge = (map, colour, x, y, d) => {
    let P = map.get(colour);
    if (!P) map.set(colour, (P = new Path2D()));
    const a = K[d], b = K[(d + 1) % 6];
    P.moveTo(x, y);
    P.lineTo(x + a[0] * gr, y + a[1] * gr);
    P.lineTo(x + b[0] * gr, y + b[1] * gr);
    P.closePath();
  };
  for (const i of cells) {
    const m = water[i] ? G.wMask[i] : G.lMask[i];
    if (!m) continue;
    const x = grid.cx(i), y = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      if (!(m & (1 << d))) continue;
      const j = grid.neighbour(i, d);
      if (water[i]) wedge(toLand, w.colors[j], x, y, d);
      else wedge(toWater, waterFill(w, j), x, y, d);
    }
  }
  for (const [map, region] of [[toLand, G.landRegion], [toWater, G.waterRegion]]) {
    if (!map.size) continue;
    ctx.save();
    ctx.clip(region, "evenodd");
    for (const [colour, P] of map) {
      ctx.fillStyle = colour;
      ctx.fill(P);
    }
    ctx.restore();
  }
}

/** The visible shoreline, split into sea and lake shores, plus the offset surf lines. */
function shorePaths(ctx, G, R, near, close, lens) {
  const view = visibleRect(ctx);
  const S = {
    sea: new Path2D(), lake: new Path2D(), surf1: new Path2D(), surf2: new Path2D(),
    ripple: new Path2D(), nSea: 0, nLake: 0,
  };
  const padV = R * 1.5;
  for (const c of G.chunks) {
    if (c.attr & A_VIRTUAL) continue;
    if (view && outside(c.bbox, view, padV)) continue;
    if (c.attr & A_LAKE) {
      traceChunk(S.lake, c);
      S.nLake++;
      if (close && !lens) traceChunk(S.ripple, c, R * 0.15);
    } else {
      traceChunk(S.sea, c);
      S.nSea++;
      if (near && !lens) {
        traceChunk(S.surf1, c, R * 0.17);
        if (close) traceChunk(S.surf2, c, R * 0.34);
      }
    }
  }
  return S;
}

function waterSide(ctx, { sea, lake, surf1, surf2, ripple, nSea, nLake }, R, px, near, close) {
  if (nSea) {
    // Shallows: turquoise, strongest against the land; then a soft foam band and a crisp waterline.
    const bands = [
      [1.3, "rgba(70,170,180,.07)"], [0.85, "rgba(80,185,190,.085)"],
      [0.48, "rgba(110,205,205,.11)"],
    ];
    for (const [k, style] of bands) {
      ctx.strokeStyle = style;
      ctx.lineWidth = Math.max(R * k, px(4));
      ctx.stroke(sea);
    }
    stroke(ctx, sea, "rgba(225,245,248,.24)", Math.max(R * 0.22, px(3)));
    stroke(ctx, sea, "rgba(242,252,252,.62)", Math.max(R * 0.075, px(2)));
  }
  if (nLake) {
    // Lakes: a lighter, cleaner rim so even a narrow lake reads at mid zoom.
    stroke(ctx, lake, "rgba(140,210,230,.16)", Math.max(R * 0.7, px(4)));
    stroke(ctx, lake, "rgba(170,225,236,.2)", Math.max(R * 0.3, px(3)));
    stroke(ctx, lake, "rgba(236,248,246,.7)", Math.max(R * 0.07, px(2.2)));
  }
  if (near && nSea) {
    ctx.setLineDash([R * 0.55, R * 0.24]);
    ctx.lineDashOffset = 0;
    stroke(ctx, surf1, "rgba(235,250,252,.4)", Math.min(px(close ? 1.6 : 1.2), R * 0.05));
    if (close) {
      ctx.setLineDash([R * 0.32, R * 0.45]);
      ctx.lineDashOffset = R * 0.2;
      stroke(ctx, surf2, "rgba(225,245,250,.22)", px(1.3));
    }
    ctx.setLineDash([]);
  }
  if (close && nLake) {
    ctx.setLineDash([R * 0.3, R * 0.3]);
    stroke(ctx, ripple, "rgba(225,245,250,.24)", px(1.1));
    ctx.setLineDash([]);
  }
}

/**
 * 3. Land side: a sandy beach rim on sea shores, a pale grassy-sand edge on lakes, with a brighter
 * line at the waterline.
 */
function landSide(ctx, G, { sea, lake, nSea, nLake }, R, px) {
  ctx.save();
  ctx.clip(G.landRegion, "evenodd");
  if (nSea) {
    stroke(ctx, sea, "rgba(226,208,156,.55)", Math.max(R * 0.13, px(2.6)));
    stroke(ctx, sea, "rgba(246,232,190,.5)", Math.max(R * 0.05, px(1.4)));
  }
  if (nLake) stroke(ctx, lake, "rgba(214,206,160,.42)", Math.max(R * 0.09, px(2.2)));
  ctx.restore();
}

function stroke(ctx, P, style, width) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke(P);
}

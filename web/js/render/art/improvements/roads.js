// Drawing roads (other highways as tracks, the National Highway System as paved roads) and
// railways (ballast, sleepers and rails).
import { DETAIL_RPX, MAJOR_MIN_RPX, RAIL2_MIN_RPX, ROAD_MIN_RPX, visibleTiles } from "./network.js";

function strokeAll(ctx, tiles, cls) {
  for (const t of tiles) {
    if (t.paths[cls]) {
      ctx.stroke(t.paths[cls]);
    }
  }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Road widths in css px at a zoom (exported for the legend / gallery). */
export function roadWidths(Rpx) {
  return { inter: clamp(Rpx * 0.095, 1.7, 9), major: clamp(Rpx * 0.06, 1.1, 5.5) };
}

/**
 * The paved National Highway System (stone kerbs, pale paving, cobble joints when close) and
 * dirt-track other highways.
 */
export function drawRoads(ctx, net, vp, o) {
  if (!net || o.Rpx < ROAD_MIN_RPX) {
    return;
  }
  const s = vp.s, Rpx = o.Rpx;
  const tiles = visibleTiles(net.roads, vp, 2 * (o.Rpx / s));
  if (!tiles.length) {
    return;
  }
  const { inter, major } = roadWidths(Rpx);
  const fade = clamp((Rpx - ROAD_MIN_RPX) / 4, 0.55, 1); // softer while just switched on
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * fade;
  if (Rpx >= MAJOR_MIN_RPX) {
    majorRoads(ctx, tiles, major, s, Rpx);
  }
  nationalHighways(ctx, tiles, inter, s, Rpx);
  ctx.globalAlpha = a0;
}

/** Major highways: a packed-earth track with a darker rut edge. */
function majorRoads(ctx, tiles, major, s, Rpx) {
  ctx.strokeStyle = "rgba(74,56,34,.55)";
  ctx.lineWidth = (major + 1.4) / s;
  strokeAll(ctx, tiles, 1);
  ctx.strokeStyle = "#c9ab78";
  ctx.lineWidth = major / s;
  strokeAll(ctx, tiles, 1);
  if (Rpx >= DETAIL_RPX) {
    ctx.strokeStyle = "rgba(120,92,56,.45)";
    ctx.lineWidth = Math.max(0.6, major * 0.18) / s;
    ctx.setLineDash([major * 0.9 / s, major * 1.6 / s]);
    strokeAll(ctx, tiles, 1);
    ctx.setLineDash([]);
  }
}

/**
 * National Highway System: dark stone kerb, pale paving, then (close) a cobble rhythm and a
 * faint crown line.
 */
function nationalHighways(ctx, tiles, inter, s, Rpx) {
  ctx.strokeStyle = "rgba(52,40,26,.8)";
  ctx.lineWidth = (inter + 2.2) / s;
  strokeAll(ctx, tiles, 0);
  ctx.strokeStyle = "#a98f63";
  ctx.lineWidth = (inter + 0.8) / s;
  strokeAll(ctx, tiles, 0);
  ctx.strokeStyle = "#e6d6ad";
  ctx.lineWidth = inter / s;
  strokeAll(ctx, tiles, 0);
  if (Rpx >= DETAIL_RPX) {
    ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(138,112,72,.5)";
    ctx.lineWidth = inter * 0.92 / s;
    ctx.setLineDash([0.7 / s, inter * 0.75 / s]);
    strokeAll(ctx, tiles, 0);
    ctx.setLineDash([]);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,250,232,.55)";
    ctx.lineWidth = Math.max(0.6, inter * 0.16) / s;
    strokeAll(ctx, tiles, 0);
  }
}

/**
 * Railroads: a ballast bed, sleepers (near), a steel line with a bright edge. Secondary lines
 * thinner, nearer.
 */
export function drawRail(ctx, net, vp, o) {
  if (!net || o.Rpx < ROAD_MIN_RPX) {
    return;
  }
  const s = vp.s, Rpx = o.Rpx;
  const tiles = visibleTiles(net.rail, vp, 2 * (Rpx / s));
  if (!tiles.length) {
    return;
  }
  const fade = clamp((Rpx - ROAD_MIN_RPX) / 4, 0.55, 1);
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * fade;
  ctx.lineJoin = "round";
  const tiers = Rpx >= RAIL2_MIN_RPX ? [1, 0] : [0];
  for (const tier of tiers) {
    const k = tier === 0 ? 1 : 0.72;
    const tie = clamp(Rpx * 0.11, 2.6, 9) * k; // sleeper length (css px)
    const steel = clamp(Rpx * 0.022, 0.9, 2.4) * k;
    // ballast bed: a pale casing, so the line reads on dark forest as well as on pale plains
    ctx.lineCap = "round";
    ctx.strokeStyle = Rpx >= 16 ? "rgba(168,154,132,.55)" : "rgba(226,214,190,.5)";
    ctx.lineWidth = (Rpx >= 16 ? tie + 1 : steel + 2.6) / s;
    strokeAll(ctx, tiles, tier);
    if (Rpx >= 16) {
      // sleepers: a dashed line as wide as a sleeper is long
      ctx.lineCap = "butt";
      ctx.strokeStyle = tier === 0 ? "#4a3424" : "rgba(74,52,36,.85)";
      ctx.lineWidth = tie / s;
      const gap = clamp(Rpx * 0.06, 2.2, 6);
      ctx.setLineDash([Math.max(0.9, gap * 0.45) / s, gap / s]);
      strokeAll(ctx, tiles, tier);
      ctx.setLineDash([]);
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2a2522";
    ctx.lineWidth = (steel + (Rpx >= 16 ? 0 : 0.5)) / s;
    strokeAll(ctx, tiles, tier);
    if (Rpx >= DETAIL_RPX) {
      ctx.strokeStyle = "rgba(210,214,222,.7)";
      ctx.lineWidth = Math.max(0.5, steel * 0.35) / s;
      strokeAll(ctx, tiles, tier);
    }
  }
  ctx.globalAlpha = a0;
}

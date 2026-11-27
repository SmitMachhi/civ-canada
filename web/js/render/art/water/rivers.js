// Rivers: each is a filled ribbon whose width grows from source to mouth (the end that lies lower,
// or in water), over a darker bank ribbon, with a lighter centre line on top. Rivers outside the
// canvas are skipped.
import { riverRibbons, strokePolyline } from "./riverRibbons.js";

// rivers array -> prepared [{pts (source → mouth), cum, len, bbox, rank}]
const riverCache = new WeakMap();

function prepRivers(w) {
  const rivers = w.raw?.rivers || [];
  let prep = riverCache.get(rivers);
  if (prep) {
    return prep;
  }
  const grid = w.grid, elev = w.raw?.elev, water = w.water;
  const height = (x, y) => {
    if (!grid || !elev) {
      return null;
    }
    const c = grid.cellAt(x, y);
    if (c < 0) {
      return null;
    }
    return water && water[c] ? -1e4 : elev[c];
  };
  prep = [];
  for (const rv of rivers) {
    let p = rv.pts;
    if (!p || p.length < 4) {
      continue;
    }
    const n = p.length;
    // pts run in either direction in world.json; make them run source → mouth.
    const h0 = height(p[0], p[1]), h1 = height(p[n - 2], p[n - 1]);
    if (h0 != null && h1 != null && h0 < h1) {
      const q = [];
      for (let k = n - 2; k >= 0; k -= 2) {
        q.push(p[k], p[k + 1]);
      }
      p = q;
    }
    const cum = new Float64Array(n / 2);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < n; k += 2) {
      if (k) {
        cum[k / 2] = cum[k / 2 - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
      }
      x0 = Math.min(x0, p[k]);
      x1 = Math.max(x1, p[k]);
      y0 = Math.min(y0, p[k + 1]);
      y1 = Math.max(y1, p[k + 1]);
    }
    prep.push({ pts: p, cum, len: cum[cum.length - 1], bbox: [x0, y0, x1, y1], rank: rv.rank });
  }
  riverCache.set(rivers, prep);
  return prep;
}

/**
 * The world rectangle the canvas shows under ctx's current (axis-aligned) transform, or null if
 * unknown.
 */
export function visibleRect(ctx) {
  if (!ctx.getTransform || !ctx.canvas) {
    return null;
  }
  const m = ctx.getTransform();
  if (!m.a || !m.d || m.b || m.c) {
    return null;
  }
  const xa = -m.e / m.a, xb = (ctx.canvas.width - m.e) / m.a;
  const ya = -m.f / m.d, yb = (ctx.canvas.height - m.f) / m.d;
  return [Math.min(xa, xb), Math.min(ya, yb), Math.max(xa, xb), Math.max(ya, yb)];
}

/** The body of water.js drawRivers (after its queued shore pass). */
export function paintRivers(ctx, w, s, Rpx, lod, lens) {
  const rivers = prepRivers(w);
  const view = visibleRect(ctx);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Mouth width in css px by rank (1 = biggest), never wider than a good part of a hex.
  const mouthPx = (rank) => Math.min(
      Math.max(0.8, (10 - rank) * 0.24 * Math.sqrt(s / 0.25)), Rpx * 0.3);
  const visible = (rv, padKm) => !view || !(rv.bbox[2] < view[0] - padKm
    || rv.bbox[0] > view[2] + padKm || rv.bbox[3] < view[1] - padKm
    || rv.bbox[1] > view[3] + padKm);
  if (lens) {
    // Lens views: one quiet constant-width line, so the rivers orient without competing with the
    // data.
    ctx.strokeStyle = "rgba(120,170,210,.45)";
    for (const rv of rivers) {
      if (!visible(rv, 10)) {
        continue;
      }
      ctx.lineWidth = mouthPx(rv.rank) * 0.8 / s;
      strokePolyline(ctx, rv.pts);
    }
    return;
  }
  riverRibbons(ctx, rivers, s, Rpx, lod, mouthPx, visible);
}

/** Stroke flat [x0, y0, x1, y1, ...] segment pairs in one path. */
export function strokeSegs(ctx, segs, style, width) {
  ctx.beginPath();
  for (let k = 0; k < segs.length; k += 4) {
    ctx.moveTo(segs[k], segs[k + 1]);
    ctx.lineTo(segs[k + 2], segs[k + 3]);
  }
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Rivers: each is a filled ribbon whose width grows from source to mouth (the end that lies lower,
// or in water), over a darker bank ribbon, with a lighter centre line on top. Rivers outside the
// canvas are skipped.
import { atLeast } from "../lod.js";

// rivers array -> prepared [{pts (source → mouth), cum, len, bbox, rank}]
const riverCache = new WeakMap();

function prepRivers(w) {
  const rivers = w.raw?.rivers || [];
  let prep = riverCache.get(rivers);
  if (prep) return prep;
  const grid = w.grid, elev = w.raw?.elev, water = w.water;
  const height = (x, y) => {
    if (!grid || !elev) return null;
    const c = grid.cellAt(x, y);
    if (c < 0) return null;
    return water && water[c] ? -1e4 : elev[c];
  };
  prep = [];
  for (const rv of rivers) {
    let p = rv.pts;
    if (!p || p.length < 4) continue;
    const n = p.length;
    // pts run in either direction in world.json; make them run source → mouth.
    const h0 = height(p[0], p[1]), h1 = height(p[n - 2], p[n - 1]);
    if (h0 != null && h1 != null && h0 < h1) {
      const q = [];
      for (let k = n - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]);
      p = q;
    }
    const cum = new Float64Array(n / 2);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < n; k += 2) {
      if (k) cum[k / 2] = cum[k / 2 - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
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
  if (!ctx.getTransform || !ctx.canvas) return null;
  const m = ctx.getTransform();
  if (!m.a || !m.d || m.b || m.c) return null;
  const xa = -m.e / m.a, xb = (ctx.canvas.width - m.e) / m.a;
  const ya = -m.f / m.d, yb = (ctx.canvas.height - m.f) / m.d;
  return [Math.min(xa, xb), Math.min(ya, yb), Math.max(xa, xb), Math.max(ya, yb)];
}

/**
 * Add a ribbon around polyline p (flat x,y pairs) to path P; halfWidth(k) gives the half width at
 * vertex k.
 */
function ribbon(P, p, halfWidth) {
  const n = p.length / 2;
  const L = new Float64Array(n * 2), Rr = new Float64Array(n * 2);
  for (let k = 0; k < n; k++) {
    const i0 = Math.max(0, k - 1) * 2, i1 = Math.min(n - 1, k + 1) * 2;
    let dx = p[i1] - p[i0], dy = p[i1 + 1] - p[i0 + 1];
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    // Miter: divide by the cosine between the vertex normal and the outgoing segment's normal
    // (capped).
    let miter = 1;
    if (k > 0 && k < n - 1) {
      let sx = p[k * 2 + 2] - p[k * 2], sy = p[k * 2 + 3] - p[k * 2 + 1];
      const sl = Math.hypot(sx, sy) || 1;
      sx /= sl;
      sy /= sl;
      miter = 1 / Math.max(0.55, dx * sx + dy * sy);
    }
    const hw = halfWidth(k) * miter;
    L[k * 2] = p[k * 2] - dy * hw;
    L[k * 2 + 1] = p[k * 2 + 1] + dx * hw;
    Rr[k * 2] = p[k * 2] + dy * hw;
    Rr[k * 2 + 1] = p[k * 2 + 1] - dx * hw;
  }
  P.moveTo(L[0], L[1]);
  for (let k = 1; k < n; k++) P.lineTo(L[k * 2], L[k * 2 + 1]);
  // Round-ish mouth: go through a point just past the end.
  const e = (n - 1) * 2;
  const ex = p[e] - p[Math.max(0, e - 2)], ey = p[e + 1] - p[Math.max(1, e - 1)];
  const el = Math.hypot(ex, ey) || 1;
  const hwEnd = halfWidth(n - 1);
  P.lineTo(p[e] + (ex / el) * hwEnd * 0.8, p[e + 1] + (ey / el) * hwEnd * 0.8);
  for (let k = n - 1; k >= 0; k--) P.lineTo(Rr[k * 2], Rr[k * 2 + 1]);
  P.closePath();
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
      if (!visible(rv, 10)) continue;
      ctx.lineWidth = mouthPx(rv.rank) * 0.8 / s;
      strokePolyline(ctx, rv.pts);
    }
    return;
  }
  riverRibbons(ctx, rivers, s, Rpx, lod, mouthPx, visible);
}

/**
 * Each river gets its own ribbons: one path for all of them would cancel where two ribbons of
 * opposite winding overlap (confluences). Banks first, then the water, then the centre lines.
 */
function riverRibbons(ctx, rivers, s, Rpx, lod, mouthPx, visible) {
  const banks = [], bodies = [], centre = new Path2D();
  let nCentre = 0;
  const showCentre = atLeast(lod, "mid");
  for (const rv of rivers) {
    const Wm = mouthPx(rv.rank);
    if (!visible(rv, (Wm * 2) / s)) continue;
    const taper = Math.min(1, rv.len / 450); // short pieces keep their width
    const frac = (k) => 1
      - taper * (1 - (0.32 + 0.68 * Math.sqrt(rv.len ? rv.cum[k] / rv.len : 1)));
    const hwPx = (k) => Math.max(0.35, (Wm * frac(k)) / 2);
    const body = new Path2D(), bank = new Path2D();
    ribbon(body, rv.pts, (k) => hwPx(k) / s);
    ribbon(bank, rv.pts, (k) => (hwPx(k) * 1.25 + 0.75) / s);
    bodies.push(body);
    banks.push(bank);
    if (showCentre && Wm >= 2.2) {
      // The centre line starts some way down, where the river has some width.
      const p = rv.pts;
      let started = false;
      for (let k = 0; k < p.length; k += 2) {
        if (rv.cum[k / 2] < rv.len * 0.3 * taper) continue;
        if (!started) {
          centre.moveTo(p[k], p[k + 1]);
          started = true;
        } else centre.lineTo(p[k], p[k + 1]);
      }
      nCentre++;
    }
  }
  ctx.fillStyle = "rgba(38,52,30,.42)";
  for (const P of banks) ctx.fill(P);
  ctx.fillStyle = "#3f8cc4";
  for (const P of bodies) ctx.fill(P);
  if (nCentre) {
    ctx.strokeStyle = "rgba(150,210,240,.55)";
    ctx.lineWidth = Math.max(0.6, Math.min(2.2, Rpx * 0.035)) / s;
    ctx.stroke(centre);
  }
}

function strokePolyline(ctx, p) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]);
  ctx.stroke();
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

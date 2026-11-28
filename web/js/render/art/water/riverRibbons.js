// River ribbons: tapered bank and body fills per river, and the centre-line polyline stroke.
import { atLeast } from "../lod.js";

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
  for (let k = 1; k < n; k++) {
    P.lineTo(L[k * 2], L[k * 2 + 1]);
  }
  // Round-ish mouth: go through a point just past the end.
  const e = (n - 1) * 2;
  const ex = p[e] - p[Math.max(0, e - 2)], ey = p[e + 1] - p[Math.max(1, e - 1)];
  const el = Math.hypot(ex, ey) || 1;
  const hwEnd = halfWidth(n - 1);
  P.lineTo(p[e] + (ex / el) * hwEnd * 0.8, p[e + 1] + (ey / el) * hwEnd * 0.8);
  for (let k = n - 1; k >= 0; k--) {
    P.lineTo(Rr[k * 2], Rr[k * 2 + 1]);
  }
  P.closePath();
}

// The centre line starts some way down, where the river has some width.
function traceCentre(centre, rv, taper) {
  const p = rv.pts;
  let started = false;
  for (let k = 0; k < p.length; k += 2) {
    if (rv.cum[k / 2] < rv.len * 0.3 * taper) {
      continue;
    }
    if (!started) {
      centre.moveTo(p[k], p[k + 1]);
      started = true;
    } else {
      centre.lineTo(p[k], p[k + 1]);
    }
  }
}

/**
 * Each river gets its own ribbons: one path for all of them would cancel where two ribbons of
 * opposite winding overlap (confluences). Banks first, then the water, then the centre lines.
 */
export function riverRibbons(ctx, rivers, s, Rpx, lod, mouthPx, visible) {
  const banks = [], bodies = [], centre = new Path2D();
  let nCentre = 0;
  const showCentre = atLeast(lod, "mid");
  for (const rv of rivers) {
    const Wm = mouthPx(rv.rank);
    if (!visible(rv, (Wm * 2) / s)) {
      continue;
    }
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
      traceCentre(centre, rv, taper);
      nCentre++;
    }
  }
  ctx.fillStyle = "rgba(38,52,30,.42)";
  for (const P of banks) {
    ctx.fill(P);
  }
  ctx.fillStyle = "#3f8cc4";
  for (const P of bodies) {
    ctx.fill(P);
  }
  if (nCentre) {
    ctx.strokeStyle = "rgba(150,210,240,.55)";
    ctx.lineWidth = Math.max(0.6, Math.min(2.2, Rpx * 0.035)) / s;
    ctx.stroke(centre);
  }
}

export function strokePolyline(ctx, p) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  for (let k = 2; k < p.length; k += 2) {
    ctx.lineTo(p[k], p[k + 1]);
  }
  ctx.stroke();
}

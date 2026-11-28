// Wooded hills: earthy mounds strung along the local ridge direction, with trees on their crests.
import { hash01 } from "../../../hex.js";
import { COVER } from "../../../terrain.js";
import { mix } from "../../../color.js";
import { BRIDGE, NV_HILL } from "./relief.js";

// Ridge directions on screen (rad; 0 = east, negative = rising to the north-east), already
// foreshortened.
export const RIDGE_ANG = [-0.9, -0.72, -0.54, -0.37, -0.2, -0.04, 0.12];

// SW–NE, the trend of the Appalachians, used where the terrain gives no clear direction
const RIDGE_BIAS = -0.45;

/**
 * Wooded hills: 1–3 earthy hill mounds strung along the local ridge direction (so the Appalachian
 * Valley-and-Ridge still runs SW–NE), then individual trees scattered over their crests and flanks,
 * depth-sorted with them. Each cell varies the count, size, spacing and tilt, so ranges never look
 * stamped.
 */
export function planWoodedHills(c) {
  const { w, i, h, vary, up, cv, elev, isForest, forestPct, lod, bridges } = c;
  const north = cv === COVER.SCRUB || cv === COVER.TUNDRA;
  const conif = cv === COVER.EVERGREEN || (!isForest && (north || elev > 1500));
  const mixed = cv === COVER.MIXED;
  const base = (w.coverRGB && w.coverRGB[cv]) || [96, 120, 64];
  const tone = `${cv}.${mix(base, [134, 124, 78], 0.5).map((q) => q | 0).join(".")}`;
  const ang = RIDGE_ANG[ridgeAngle(w, i)] + (h(7) - 0.5) * 0.35; // ±10° of tilt per cell
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const n = moundCount(lod, h(8));
  const spread = 0.62 + h(9) * 0.3;
  const mounds = [];
  for (let k = 0; k < n; k++) {
    const t = n === 1 ? (h(11) - 0.5) * 0.2
      : (k / (n - 1) - 0.5) * spread + (h(11 + k) - 0.5) * 0.12;
    const f = moundScale(n, k) + h(14 + k) * 0.22;
    const px = ux * t + (h(17 + k) - 0.5) * 0.1, py = 0.16 + uy * t * 0.7 + (h(20 + k) - 0.5) * 0.1;
    up("hill", tone, vary(24 + k, NV_HILL), px, py, f, py);
    mounds.push([px, py, f]);
  }
  for (let d = 0; d < (bridges && lod !== "far" ? 3 : 0); d++) {
    const j = w.grid.neighbour(i, d);
    if (j < 0 || w.water[j] || w.relief[j] !== 1 || h(30 + d) > 0.55) {
      continue;
    }
    const [bx, by] = BRIDGE[d];
    const py = by + 0.15 + (h(33 + d) - 0.5) * 0.1, f = 0.48 + h(36 + d) * 0.18;
    up("hill", tone, vary(39 + d, NV_HILL), bx + (h(42 + d) - 0.5) * 0.2, py, f, py);
    mounds.push([bx, py, f]);
  }
  planWoodedTrees({ up, h, vary, conif, mixed, lod, forestPct, n, mounds });
  // A few trees on the flat around the foot, so the hill stands in woods rather than on a lawn.
  if (lod !== "far") {
    for (let k = 0, m = lod === "mid" ? 2 : 4; k < m; k++) {
      const tx = (h(200 + k) - 0.5) * 1.3, ty = 0.42 + h(210 + k) * 0.22;
      const kind = conif || (mixed && h(220 + k) < 0.5) ? "conif" : "decid";
      up("tree", kind, vary(230 + k, 6), tx, ty, 0.6 + h(240 + k) * 0.2);
    }
  }
}

const TREES_PER_LOD = { far: 4, mid: 8, near: 11 };

/** Number of mounds in a wooded cell: one when far, else 1, 2 or 3 by the roll. */
function moundCount(lod, roll) {
  if (lod === "far") {
    return 1;
  }
  if (roll < 0.28) {
    return 1;
  }
  return roll < 0.8 ? 2 : 3;
}

/** Mound size by place k of n: a lone mound is biggest; the middle one in a row is fuller. */
function moundScale(n, k) {
  if (n === 1) {
    return 1.15;
  }
  if (k === 1 || (n === 2 && k === 0)) {
    return 1.0;
  }
  return 0.8;
}

// Trees: more where the forest is denser and the zoom closer; each stands on a mound's profile.
function planWoodedTrees({ up, h, vary, conif, mixed, lod, forestPct, n, mounds }) {
  const dens = Math.max(0.45, Math.min(1, forestPct / 75));
  const perLod = TREES_PER_LOD[lod] ?? 15;
  const total = Math.round(perLod * dens);
  for (let k = 0; k < total; k++) {
    const [mx, my, f] = mounds[k % Math.min(mounds.length, n + 1)];
    const u = (h(100 + k) - 0.5) * 1.8; // -0.9 … 0.9 across the mound
    const hh = 0.26 * f * Math.max(0, 1 - u * u * 0.95);
    const tx = mx + u * 0.46 * f - 0.03 * f, ty = my - hh * (0.2 + h(120 + k) * 0.75);
    const kind = conif || (mixed && h(140 + k) < 0.5) ? "conif" : "decid";
    const ts = (0.46 + h(160 + k) * 0.16) * (0.7 + 0.3 * f);
    up("tree", kind, vary(180 + k, 6), tx, ty, ts, my + 0.001 + (ty - my + 0.3) * 0.01);
  }
}

/**
 * Ridge direction bucket: across the local elevation gradient, pulled toward SW–NE where the slope
 * is gentle.
 */
function ridgeAngle(w, i) {
  const { grid } = w, e = w.raw.elev;
  // Elevation gradient (m per km, x east / y south) at a cell; smoothed over the cell and its ring
  // so one noisy neighbour cannot swing the direction and neighbouring ridges stay parallel.
  const grad = (c) => {
    const z = e[c];
    const E = (d) => {
      const j = grid.neighbour(c, d);
      return j < 0 || w.water[j] ? z : e[j];
    };
    // rows are 1.5 R apart
    return [(E(0) - E(3)) / (2 * grid.W), (E(1) + E(2) - E(4) - E(5)) / (6 * grid.R)];
  };
  let [gx, gy] = grad(i);
  for (let d = 0; d < 6; d++) {
    const j = grid.neighbour(i, d);
    if (j < 0 || w.water[j]) {
      continue;
    }
    const [jx, jy] = grad(j);
    gx += jx * 0.5;
    gy += jy * 0.5;
  }
  gx /= 4;
  gy /= 4;
  const bx = Math.cos(RIDGE_BIAS), by = Math.sin(RIDGE_BIAS);
  let ax = -gy, ay = gx * 0.62; // across the gradient, foreshortened like the art
  const m = Math.hypot(ax, ay);
  let vx = bx, vy = by;
  if (m > 1e-6) {
    if (ax * bx + ay * by < 0) {
      (ax = -ax), (ay = -ay);
    }
    const wgt = Math.min(0.65, Math.hypot(gx, gy) / 8);
    vx = bx * (1 - wgt) + (ax / m) * wgt;
    vy = by * (1 - wgt) + (ay / m) * wgt;
  }
  const ang = Math.atan2(vy, vx) + (hash01(i, 77) - 0.5) * 0.1;
  let best = 0;
  for (let k = 1; k < RIDGE_ANG.length; k++) {
    if (Math.abs(RIDGE_ANG[k] - ang) < Math.abs(RIDGE_ANG[best] - ang)) {
      best = k;
    }
  }
  return best;
}

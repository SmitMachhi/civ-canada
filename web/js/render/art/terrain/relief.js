// Relief planning: mountain massifs, hill mounds and mesas per cell, with bridges toward
// neighbours of the same relief so ranges run on across hexes.
import { COVER } from "../../../terrain.js";
import { inGreatBasin, onPlateau } from "./geo.js";
import { planWoodedHills } from "./woodedHills.js";

// Midpoints of the edges shared with the E, SE and SW neighbours (R units): where "bridge" stamps
// go, so a range runs on across hexes. Each pair of cells is bridged once (by the cell to the west
// / north).
export const BRIDGE = [[Math.sqrt(3) / 2, 0], [Math.sqrt(3) / 4, 0.75], [-Math.sqrt(3) / 4, 0.75]];

export const NV_MTN = 12, NV_HILL = 12, NV_RIDGE = 4, NV_MESA = 6;

/**
 * Mountains and peaks: 1–3 massifs per cell (jittered, rescaled), bridges toward mountain
 * neighbours, foothills.
 */
export function planMountains(c) {
  const { w, i, h, vary, up, elev, desert, snowy, near, city, lod, bridges } = c;
  const plateau = desert && !snowy && onPlateau(w, i);
  // higher ground, taller peaks
  const hf = Math.min(1.14, Math.max(0.82, 0.8 + (elev - 1200) / 6000));
  if (plateau && h(3) < 0.34) {
    // Canyon country: a table mesa, sometimes with a butte standing off it.
    const jx = (h(1) - 0.5) * 0.4, jy = (h(2) - 0.5) * 0.16;
    up("mesa", "mesa", vary(4, NV_MESA), jx, 0.3 + jy, 0.9 + h(5) * 0.25);
    if (h(6) < 0.5) {
      const bx = jx + (h(8) < 0.5 ? -0.62 : 0.64);
      up("mesa", "butte", vary(7, NV_MESA), bx, 0.52 + (h(9) - 0.5) * 0.1, 0.62 + h(10) * 0.2);
    }
  } else {
    const style = mtnStyle(c, plateau);
    const basin = desert && !snowy && inGreatBasin(w, i);
    const jx = (h(1) - 0.5) * 0.5, jy = (h(2) - 0.5) * 0.22;
    // Great Basin ranges vary more in size and line up north–south; elsewhere massifs cluster side
    // by side.
    const f0 = basin ? 0.6 + h(5) * 0.55 : 0.8 + h(5) * 0.3;
    up("mtn", style, vary(4, NV_MTN), jx * (basin ? 0.5 : 1), (basin ? 0.02 : 0.26) + jy, f0 * hf);
    const extra = lod === "far" ? 0 : h(8) < 0.3 ? 0 : h(8) < 0.78 ? 1 : 2;
    const side = h(9) < 0.5 ? -1 : 1;
    for (let k = 0; k < extra; k++) {
      const sd = k ? -side : side;
      const ex = basin ? jx * 0.5 + (h(10 + k) - 0.5) * 0.3
        : jx * 0.4 + sd * (0.45 + h(10 + k) * 0.2);
      const ey = basin ? (k ? -0.42 : 0.52) + (h(12 + k) - 0.5) * 0.1
        : k ? 0.5 + (h(12 + k) - 0.5) * 0.1 : 0.02 + (h(12 + k) - 0.5) * 0.14;
      const f = basin ? 0.4 + h(14 + k) * 0.35 : 0.5 + h(14 + k) * 0.22;
      up("mtn", style, vary(16 + k, NV_MTN), ex, ey, f * hf);
    }
    for (let d = 0; d < (bridges ? 3 : 0); d++) {
      const j = w.grid.neighbour(i, d);
      if (j < 0 || w.water[j] || w.relief[j] < 2 || h(20 + d) > 0.8) continue;
      const [bx, by] = BRIDGE[d];
      const px = bx + (h(27 + d) - 0.5) * 0.2, py = by + 0.2 + (h(30 + d) - 0.5) * 0.1;
      up("mtn", style, vary(24 + d, NV_MTN), px, py, (0.55 + h(33 + d) * 0.2) * hf);
    }
  }
  if (!near || city) return;
  planFoothills(c);
}

/** Foothills: a stand of trees, shrubs, or some sage and boulders at the foot of the range. */
function planFoothills({ h, vary, up, cv, desert, isForest, snowy }) {
  const foot = (k) => [(h(40 + k) - 0.5) * 1.2, 0.6 + h(42 + k) * 0.14];
  if (isForest) {
    const kind = snowy ? "conifsnow" : cv === COVER.DECIDUOUS ? "mixed" : "conif";
    for (let k = 0, n = 1 + (h(44) < 0.5); k < n; k++) {
      up("clump", kind, vary(45 + k, 8), ...foot(k), 0.5 + h(47 + k) * 0.15);
    }
  } else if (cv === COVER.SCRUB) {
    up("shrub", "", vary(45, 6), ...foot(0), 0.9);
  } else if (desert) {
    up("sage", "", vary(45, 6), ...foot(0), 0.9);
    if (h(46) < 0.6) up("rocks", "", vary(47, 6), ...foot(1), 0.85);
  }
}

function mtnStyle({ alpine, cv, desert, snowy, isForest }, plateau) {
  if (alpine) return snowy ? "peak" : "arid";
  if (desert) return snowy ? "rocksnow" : plateau ? "desert" : "arid";
  const green = isForest || cv === COVER.GRASS || cv === COVER.CROP || cv === COVER.WETLAND
    || cv === COVER.SCRUB;
  if (green) return snowy ? "greensnow" : "green";
  return snowy ? "rocksnow" : "rock";
}

/**
 * Hills: forest ridges, plateau buttes, or 1–3 cover-tinted mounds plus bridges. Returns the spots
 * on top.
 */
export function planHills(c) {
  const { w, i, h, vary, up, cv, desert, isForest, forestPct, lod, bridges } = c;
  const tops = [];
  if (isForest ? forestPct >= 20 : forestPct >= 40) {
    planWoodedHills(c);
    tops.ridge = true;
    return tops;
  }
  if (desert && onPlateau(w, i) && h(3) < 0.34) {
    const bx = (h(1) - 0.5) * 0.4, by = 0.3 + (h(2) - 0.5) * 0.16;
    up("mesa", "butte", vary(4, NV_MESA), bx, by, 0.72 + h(5) * 0.25);
    return tops;
  }
  const tone = hillTone(w, cv);
  const mound = (v, px, py, f) => {
    up("hill", tone, v, px, py, f, py);
    tops.push([px - 0.04 * f, py - 0.17 * f, py, 0.34 * f]);
  };
  const jx = (h(1) - 0.5) * 0.5, jy = (h(2) - 0.5) * 0.22;
  mound(vary(4, NV_HILL), jx, 0.22 + jy, 0.85 + h(5) * 0.3);
  const extra = lod === "far" ? 0 : h(8) < 0.35 ? 0 : h(8) < 0.8 ? 1 : 2;
  const side = h(9) < 0.5 ? -1 : 1;
  for (let k = 0; k < extra; k++) {
    const sd = k ? -side : side;
    const mx = jx * 0.4 + sd * (0.46 + h(10 + k) * 0.16);
    const my = k ? 0.5 + (h(12 + k) - 0.5) * 0.1 : -0.06 + (h(12 + k) - 0.5) * 0.12;
    mound(vary(16 + k, NV_HILL), mx, my, 0.55 + h(14 + k) * 0.25);
  }
  for (let d = 0; d < (bridges ? 3 : 0); d++) {
    const j = w.grid.neighbour(i, d);
    if (j < 0 || w.water[j] || w.relief[j] < 1 || h(20 + d) > 0.65) continue;
    const [bx, by] = BRIDGE[d];
    const py = by + 0.15 + (h(30 + d) - 0.5) * 0.1;
    const px = bx + (h(27 + d) - 0.5) * 0.2;
    up("hill", tone, vary(24 + d, NV_HILL), px, py, 0.5 + h(33 + d) * 0.2, py);
  }
  return tops;
}

/** Hill tint key: the cover's own colour, so hills sit naturally on their tile. */
function hillTone(w, cv) {
  const c = (w.coverRGB && w.coverRGB[cv])
    || (cv === COVER.NONE ? [138, 136, 110] : [150, 160, 100]);
  return `${cv}.${c.map((v) => v | 0).join(".")}`;
}

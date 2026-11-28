// Relief planning: mountain massifs and hill mounds per cell, with bridges toward
// neighbours of the same relief so ranges run on across hexes.
import { COVER } from "../../../terrain.js";
import { planWoodedHills } from "./woodedHills.js";

// Midpoints of the edges shared with the E, SE and SW neighbours (R units): where "bridge" stamps
// go, so a range runs on across hexes. Each pair of cells is bridged once (by the cell to the west
// / north).
export const BRIDGE = [[Math.sqrt(3) / 2, 0], [Math.sqrt(3) / 4, 0.75], [-Math.sqrt(3) / 4, 0.75]];

export const NV_MTN = 12, NV_HILL = 12, NV_RIDGE = 4;

/**
 * Mountains and peaks: 1–3 massifs per cell (jittered, rescaled), bridges toward mountain
 * neighbours, foothills.
 */
export function planMountains(c) {
  const { w, i, h, vary, up, elev, near, city, lod, bridges } = c;
  // higher ground, taller peaks
  const hf = Math.min(1.14, Math.max(0.82, 0.8 + (elev - 1200) / 6000));
  const style = mtnStyle(c);
  const jx = (h(1) - 0.5) * 0.5, jy = (h(2) - 0.5) * 0.22;
  up("mtn", style, vary(4, NV_MTN), jx, 0.26 + jy, (0.8 + h(5) * 0.3) * hf);
  const extra = extraMounds(lod, h(8), 0.3, 0.78);
  const side = h(9) < 0.5 ? -1 : 1;
  for (let k = 0; k < extra; k++) {
    const sd = k ? -side : side;
    const ex = jx * 0.4 + sd * (0.45 + h(10 + k) * 0.2);
    const ey = k ? 0.5 + (h(12 + k) - 0.5) * 0.1 : 0.02 + (h(12 + k) - 0.5) * 0.14;
    up("mtn", style, vary(16 + k, NV_MTN), ex, ey, (0.5 + h(14 + k) * 0.22) * hf);
  }
  for (let d = 0; d < (bridges ? 3 : 0); d++) {
    const j = w.grid.neighbour(i, d);
    if (j < 0 || w.water[j] || w.relief[j] < 2 || h(20 + d) > 0.8) {
      continue;
    }
    const [bx, by] = BRIDGE[d];
    const px = bx + (h(27 + d) - 0.5) * 0.2, py = by + 0.2 + (h(30 + d) - 0.5) * 0.1;
    up("mtn", style, vary(24 + d, NV_MTN), px, py, (0.55 + h(33 + d) * 0.2) * hf);
  }
  if (!near || city) {
    return;
  }
  planFoothills(c);
}

/** Extra mounds beside the first: none when far; else 0, 1 or 2 by the roll against two cuts. */
function extraMounds(lod, roll, none, one) {
  if (lod === "far") {
    return 0;
  }
  if (roll < none) {
    return 0;
  }
  return roll < one ? 1 : 2;
}

/** Foothill clump kind: snowy ground gets snowy conifers, deciduous cover mixed woods. */
function foothillKind(snowy, cv) {
  if (snowy) {
    return "conifsnow";
  }
  return cv === COVER.DECIDUOUS ? "mixed" : "conif";
}

/** Foothills: a stand of trees, shrubs, or scree boulders at the foot of the range. */
function planFoothills({ h, vary, up, cv, barren, isForest, snowy }) {
  const foot = (k) => [(h(40 + k) - 0.5) * 1.2, 0.6 + h(42 + k) * 0.14];
  if (isForest) {
    const kind = foothillKind(snowy, cv);
    for (let k = 0, n = 1 + (h(44) < 0.5); k < n; k++) {
      up("clump", kind, vary(45 + k, 8), ...foot(k), 0.5 + h(47 + k) * 0.15);
    }
  } else if (cv === COVER.SCRUB) {
    up("shrub", "", vary(45, 6), ...foot(0), 0.9);
  } else if (barren) {
    up("rocks", "", vary(45, 6), ...foot(0), 0.9);
    if (h(46) < 0.6) {
      up("rocks", "", vary(47, 6), ...foot(1), 0.85);
    }
  }
}

function mtnStyle({ alpine, cv, barren, snowy, isForest }) {
  if (alpine) {
    return snowy ? "peak" : "rock";
  }
  if (barren) {
    return snowy ? "rocksnow" : "rock";
  }
  const green = isForest || cv === COVER.GRASS || cv === COVER.CROP || cv === COVER.WETLAND
    || cv === COVER.SCRUB;
  if (green) {
    return snowy ? "greensnow" : "green";
  }
  return snowy ? "rocksnow" : "rock";
}

/**
 * Hills: forest ridges, or 1–3 cover-tinted mounds plus bridges. Returns the spots
 * on top.
 */
export function planHills(c) {
  const { w, i, h, vary, up, cv, isForest, forestPct, lod, bridges } = c;
  const tops = [];
  if (isForest ? forestPct >= 20 : forestPct >= 40) {
    planWoodedHills(c);
    tops.ridge = true;
    return tops;
  }
  const tone = hillTone(w, cv);
  const mound = (v, px, py, f) => {
    up("hill", tone, v, px, py, f, py);
    tops.push([px - 0.04 * f, py - 0.17 * f, py, 0.34 * f]);
  };
  const jx = (h(1) - 0.5) * 0.5, jy = (h(2) - 0.5) * 0.22;
  mound(vary(4, NV_HILL), jx, 0.22 + jy, 0.85 + h(5) * 0.3);
  const extra = extraMounds(lod, h(8), 0.35, 0.8);
  const side = h(9) < 0.5 ? -1 : 1;
  for (let k = 0; k < extra; k++) {
    const sd = k ? -side : side;
    const mx = jx * 0.4 + sd * (0.46 + h(10 + k) * 0.16);
    const my = k ? 0.5 + (h(12 + k) - 0.5) * 0.1 : -0.06 + (h(12 + k) - 0.5) * 0.12;
    mound(vary(16 + k, NV_HILL), mx, my, 0.55 + h(14 + k) * 0.25);
  }
  for (let d = 0; d < (bridges ? 3 : 0); d++) {
    const j = w.grid.neighbour(i, d);
    if (j < 0 || w.water[j] || w.relief[j] < 1 || h(20 + d) > 0.65) {
      continue;
    }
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

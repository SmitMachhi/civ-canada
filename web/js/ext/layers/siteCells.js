// The hex each map-art site is drawn on: its own, or the best free hex near it.
import { metroSpill } from "../../render/art/city.js";

// Hexes a site should not stand on: city tiles, big metros' spill tiles, and the two hexes above a
// sizeable city where its banner plate sits (banners are drawn over the map every frame, so a site
// there would be hidden).
const BANNER_POP = 2.5e5;
export function blockedCells(w) {
  const out = new Set(w.cityByCell.keys());
  try {
    for (const c of metroSpill(w).keys()) {
      out.add(c);
    }
  } catch { /* no spill art: city tiles only */ }
  for (const [cell, city] of w.cityByCell) {
    if (!(city.population >= BANNER_POP)) {
      continue;
    }
    for (const d of [4, 5]) {
      const j = w.grid.neighbour(cell, d);
      if (j >= 0) {
        out.add(j);
      }
    }
  }
  return out;
}

// The hexes one ring out from each hex of ring1.
function nextRing(grid, ring1) {
  const ring2 = new Set();
  for (const c of ring1) {
    if (c >= 0) {
      for (let d = 0; d < 6; d++) {
        ring2.add(grid.neighbour(c, d));
      }
    }
  }
  return ring2;
}

/**
 * The hex to draw a site on: its own, or for a blocked hex the best free one: its own footprint
 * nearby or one ring out, and only when that ring is all taken (a dense metro on a coast) two rings
 * out. Null-safe for sites without x/y.
 */
const WATER_OK = new Set(["coast"]);
export function chooseCell(m, it, blocked, load) {
  const { grid } = m.w;
  if (!blocked.has(it.cell)) {
    return it.cell;
  }
  const tx = Number.isFinite(it.data.x) ? it.data.x : grid.cx(it.cell);
  const ty = Number.isFinite(it.data.y) ? it.data.y : grid.cy(it.cell);
  const own = new Set(Array.isArray(it.data.cells) ? it.data.cells : []);
  // a harbour, a bridge or a lighthouse may stand on water
  const waterOk = WATER_OK.has(it.motif);
  const ring1 = new Set();
  for (let d = 0; d < 6; d++) {
    ring1.add(grid.neighbour(it.cell, d));
  }
  // a fort or park that spans several hexes may stand anywhere on its own ground nearby
  for (const c of own) {
    if (Math.hypot(grid.cx(c) - tx, grid.cy(c) - ty) < 2.6 * grid.R) {
      ring1.add(c);
    }
  }
  const pick = (cand, extra) => {
    let best = -1, bestS = Infinity;
    for (const c of cand) {
      if (!(c >= 0) || c === it.cell || blocked.has(c)) {
        continue;
      }
      if ((m.w.water?.[c] && !waterOk) || m.w.raw.owner[c] === -2) {
        continue;
      }
      const sc = Math.hypot(grid.cx(c) - tx, grid.cy(c) - ty) / grid.R + extra
        + (load.get(c) || 0) * 0.7 - (own.has(c) ? 0.4 : 0) +
        (m.w.resources?.byCell?.get(c)?.length ? 0.3 : 0);
      if (sc < bestS) {
        bestS = sc;
        best = c;
      }
    }
    return best;
  };
  let best = pick(ring1, 0);
  if (best < 0) {
    const ring2 = nextRing(grid, ring1);
    best = pick(ring2, 0.5);
  }
  return best >= 0 ? best : it.cell;
}

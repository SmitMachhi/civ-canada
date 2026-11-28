// City size: when a city is a dot or a tile, its size class, and the metro spill onto urban
// neighbours of big metros.
import { COVER } from "../../../terrain.js";

/** Cities draw as a dot (on top of the terrain) rather than a full tile when hexes are small. */
export const cityIsDot = (city, Rpx) =>
  Rpx < 9 || (Rpx < 18 && city.population < 2.5e5) || (Rpx < 26 && city.population < 1e5);

/** A dot's radius as a fraction of the hex radius: bigger when zoomed out, bigger for metros. */
export function dotFraction(big, Rpx) {
  if (Rpx >= 9) {
    return 0.19;
  }
  return big ? 0.34 : 0.27;
}

const SPILL_MIN_POP = 1.5e6;

const spills = new WeakMap(); // world → Map(cell → pseudo-city)

/**
 * Neighbour hexes of big metros drawn as smaller city tiles: 1 for 1.5M+, 2 for 5M+, the most
 * developed urban ones.
 */
export function metroSpill(w) {
  let out = spills.get(w);
  if (out) {
    return out;
  }
  out = new Map();
  const { grid } = w, dev = w.pct?.developed;
  for (const [cell, city] of w.cityByCell) {
    if (!(city.population >= SPILL_MIN_POP)) {
      continue;
    }
    const cand = [];
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(cell, d);
      if (j < 0 || w.water[j] || w.cityByCell.has(j) || out.has(j)) {
        continue;
      }
      if (w.cover[j] !== COVER.URBAN) {
        continue;
      }
      cand.push([j, dev ? dev[j] || 0 : 50]);
    }
    cand.sort((a, b) => b[1] - a[1]);
    const n = city.population >= 5e6 ? 2 : 1;
    cand.slice(0, n).forEach(([j], k) => {
      const population = (city.population >= 5e6 ? 9e5 : 5e5) / (k + 1);
      out.set(j, { id: `spill-${j}`, name: city.name, capital: false, of: city, population });
    });
  }
  spills.set(w, out);
  return out;
}

/** Zoomed far out only the big cities show at all. */
export const cityTileVisible = (city, Rpx) =>
    !(Rpx < 9 && city.population < (Rpx < 6 ? 1e6 : 2.5e5));

// Size classes:
//   extent   how far (hex apothem = 1) the paved pad reaches
//   lot      block pitch in R at full zoom (never smaller than LOT_MIN_PX css px)
//   core     centrality (0 edge … 1 centre) above which blocks get towers; mid likewise for
//            mid-rise blocks
//   height   tallest tower in R
//   park     share of blocks that are parks
//   ragged   chance that an outer block is left out (an irregular edge)
//   grey     how grey the lawn base of the hex is (0 green … 1 concrete)
//   fringe   houses and trees on the unpaved rest of the hex
//   civic    one block becomes a church / meeting house
export const CITY_CLASSES = [
  { id: "village", min: 0, village: true },
  {
    id: "town", min: 1.5e5, extent: 0.66, lot: 0.2, core: 0.9, mid: 0.55, height: 0.2,
    park: 0.05, ragged: 0.4, grey: 0.08, fringe: true, civic: true,
  },
  {
    id: "city", min: 4e5, extent: 0.8, lot: 0.18, core: 0.66, mid: 0.33, height: 0.44,
    park: 0.06, ragged: 0.32, grey: 0.14, fringe: true, civic: true,
  },
  {
    id: "metropolis", min: 1.5e6, extent: 0.9, lot: 0.16, core: 0.5, mid: 0.18, height: 0.58,
    park: 0.06, ragged: 0.25, grey: 0.2, fringe: true,
  },
  {
    id: "megalopolis", min: 5e6, extent: 0.96, lot: 0.145, core: 0.36, mid: 0.08, height: 0.68,
    park: 0.05, ragged: 0.12, grey: 0.26, fringe: false,
  },
];

export const LOT_MIN_PX = 5.5;

export function cityClass(population) {
  let c = CITY_CLASSES[0];
  for (const k of CITY_CLASSES) {
    if (population >= k.min) {
      c = k;
    }
  }
  return c;
}

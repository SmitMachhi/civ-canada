// The plan of a suburban fringe cell: winding roads and cul-de-sacs, an amenity, houses, trees.
import { mix, shade } from "../../../color.js";
import { rng } from "../sprites.js";
import { hexRho, pick } from "./iso.js";
import { planRoads } from "./suburbRoads.js";

// Drawn in R units (1 = hex radius) around the cell centre; upx = device px per unit; v = variant;
// kind "small" is the compact version used on hills. The plan (roads, houses, trees, amenity) is
// shared by the ground and build sprites.

const SUB_ROOFS = [
  [164, 71, 58], [107, 111, 122], [138, 90, 60], [79, 93, 110], [179, 107, 69], [91, 74, 68],
  [128, 64, 54],
];
const SUB_WALLS = [
  [239, 230, 210], [226, 215, 189], [216, 223, 224], [240, 220, 192], [230, 225, 214],
];

export const suburbPlans = new Map();

function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}

export function suburbPlan(v, small) {
  const key = `${v}|${small ? 1 : 0}`;
  let plan = suburbPlans.get(key);
  if (plan) {
    return plan;
  }
  const r = rng(v * 7349 + (small ? 5 : 11));
  const lim = small ? 0.5 : 0.82;
  const inHex = (x, y, m = 0) => hexRho(x, y, 1) <= lim - m;
  const S = { r, lim, inHex, small, roads: [], bulbs: [] };
  const { roads, bulbs } = S;
  const along = planRoads(S);
  const roadDist = (x, y) => {
    let d = Infinity;
    for (const R2 of roads) {
      for (let k = 1; k < R2.length; k++) {
        d = Math.min(d, segDist(x, y, R2[k - 1], R2[k]));
      }
    }
    for (const [bx, by, br] of bulbs) {
      d = Math.min(d, Math.hypot(x - bx, y - by) - br);
    }
    return d;
  };
  const amenity = small ? null : planAmenity(S, along);
  const inAmenity = (x, y, m) => amenity && Math.abs(x - amenity.x) < 0.17 + m
    && Math.abs(y - amenity.y) < 0.12 + m;
  const houses = planHouses(S, roadDist, inAmenity);
  const trees = planTrees(S, houses, roadDist, inAmenity);
  // Lawn tone varies by variant.
  const lawn = shade(mix([116, 152, 80], [146, 156, 92], r()), (r() - 0.5) * 0.12);
  plan = { lim, roads, bulbs, houses, trees, amenity, lawn };
  suburbPlans.set(key, plan);
  return plan;
}

/**
 * An amenity by the collector: a strip mall with its parking lot, or a school with its playing
 * field.
 */
function planAmenity({ r, inHex, roads, bulbs }, along) {
  const { ca, sa } = along;
  let amenity = null;
  for (const t of [0.45, -0.45, 0.15, -0.15]) {
    for (const sg of [1, -1]) {
      const [cx0, cy0] = along(t);
      const x = cx0 - sa * sg * 0.17, y = cy0 + ca * sg * 0.17;
      if (amenity || !inHex(x, y, 0.16)) {
        continue;
      }
      let clear = Infinity;
      for (let k = 1; k < roads.length; k++) {
        for (let q = 1; q < roads[k].length; q++) {
          clear = Math.min(clear, segDist(x, y, roads[k][q - 1], roads[k][q]));
        }
      }
      for (const [bx, by, br] of bulbs) {
        clear = Math.min(clear, Math.hypot(x - bx, y - by) - br);
      }
      if (clear < 0.17) {
        continue;
      }
      amenity = { x, y, kind: r() < 0.5 ? "school" : "mall", a: 0.11, b: 0.065 };
    }
  }
  return amenity;
}

/**
 * Houses: both sides of every road, then around the bulbs; nothing too close to a road or another
 * house.
 */
function planHouses({ r, inHex, small, roads, bulbs }, roadDist, inAmenity) {
  const roofs = [pick(SUB_ROOFS, r()), pick(SUB_ROOFS, r()), pick(SUB_ROOFS, r())];
  const houses = [];
  const hs = small ? 0.048 : 0.052;
  const tryHouse = (x, y, ridge) => {
    if (!inHex(x, y, 0.04) || roadDist(x, y) < 0.062 || inAmenity(x, y, 0.03)) {
      return;
    }
    for (const h of houses) {
      if (Math.hypot(h.x - x, h.y - y) < 0.098) {
        return;
      }
    }
    houses.push({
      x, y, s: hs * (0.9 + r() * 0.2), ridge, wall: pick(SUB_WALLS, r()),
      roof: roofs[Math.floor(r() * 3)],
    });
  };
  for (const R2 of roads) {
    let carry = 0.05;
    for (let k = 1; k < R2.length; k++) {
      const [ax, ay] = R2[k - 1], [bx, by] = R2[k];
      const sl = Math.hypot(bx - ax, by - ay);
      if (!sl) {
        continue;
      }
      const tx = (bx - ax) / sl, ty = (by - ay) / sl;
      const ridge = Math.abs(tx * 0.866 + ty * 0.5) >= Math.abs(-tx * 0.866 + ty * 0.5) ? 0 : 1;
      let d = carry;
      for (; d < sl; d += 0.106) {
        const x = ax + tx * d, y = ay + ty * d;
        tryHouse(x - ty * 0.088, y + tx * 0.088, ridge);
        tryHouse(x + ty * 0.088, y - tx * 0.088, ridge);
      }
      carry = d - sl;
    }
  }
  for (const [bx, by, br] of bulbs) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + r() * 0.4;
      tryHouse(bx + Math.cos(a) * (br + 0.08), by + Math.sin(a) * (br + 0.08), k % 2);
    }
  }
  return houses;
}

/** Tree clumps in the gaps, plus a few yard trees. */
function planTrees({ r, lim, inHex, small }, houses, roadDist, inAmenity) {
  const trees = [];
  const tryTree = (x, y) => {
    if (!inHex(x, y, 0.02) || roadDist(x, y) < 0.045 || inAmenity(x, y, 0)) {
      return;
    }
    for (const h of houses) {
      if (Math.hypot(h.x - x, h.y - y) < 0.07) {
        return;
      }
    }
    for (const t of trees) {
      if (Math.hypot(t.x - x, t.y - y) < 0.045) {
        return;
      }
    }
    trees.push({ x, y, h: 0.06 + r() * 0.025, conifer: r() < 0.22 });
  };
  const nc = small ? 2 : 4 + Math.floor(r() * 3);
  for (let c = 0; c < nc; c++) {
    let cx = 0, cy = 0;
    for (let tries = 0; tries < 14; tries++) {
      cx = (r() - 0.5) * 1.5 * lim;
      cy = (r() - 0.5) * 1.6 * lim;
      if (inHex(cx, cy, 0.06) && roadDist(cx, cy) > 0.09) {
        break;
      }
    }
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      tryTree(cx + (r() - 0.5) * 0.2, cy + (r() - 0.5) * 0.15);
    }
  }
  for (const h of houses) {
    if (r() < 0.3) {
      tryTree(h.x + (r() - 0.5) * 0.06, h.y - 0.075);
    }
  }
  return trees;
}

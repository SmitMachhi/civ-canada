// The street-grid layout of a town or bigger: blocks, their types, the fringe outside the pad.
import { hash01 } from "../../../hex.js";
import { foot, hexRho, iso } from "./iso.js";
import { LOT_MIN_PX } from "./size.js";

/**
 * Blocks of the tile: {L (pitch), sw (street width), bh (block half size), lots: [{x, y, u, v, c,
 * id, type}], fringe: [{x, y, id}]} (km). `sig` is the city's signature piece and `capR` its
 * extent (city/signature.js), or both null: the blocks it covers are reserved.
 */
export function gridLayout(cls, seed, R, Rpx, sig, capR) {
  const L = Math.max(cls.lot * R, (LOT_MIN_PX / Rpx) * R);
  const sw = Math.max(L * 0.19, (1.3 / Rpx) * R);
  const half = L / 2, bh = half - sw / 2;
  const n = Math.ceil((R * 1.2) / L) + 1;
  const lots = [], fringe = [];
  const H = (id, salt) => hash01(seed * 7919 + id, salt);
  for (let u = -n; u <= n; u++) {
    for (let v = -n; v <= n; v++) {
      const [x, y] = iso(u * L, v * L);
      const id = (u + 64) * 131 + (v + 64);
      const rho = Math.max(...foot(x, y, half, half).map((q) => hexRho(q[0], q[1], R)));
      const rc = hexRho(x, y, R);
      const reserved = !!sig && sig.reserved(u * L, v * L, L, capR);
      const cut = !reserved && rc > cls.extent * 0.68 && H(id, 10) < cls.ragged;
      if (rho <= cls.extent && !cut) {
        const c = Math.max(0, Math.min(1, 1 - rc / cls.extent + (H(id, 11) - 0.5) * 0.16));
        lots.push({ x, y, u, v, c, id, type: reserved ? "reserved" : null });
      } else if (cls.fringe && rho <= 0.86) {
        fringe.push({ x, y, id });
      }
    }
  }
  assignTypes(cls, lots, H, !!sig);
  return { L, sw, half, bh, lots, fringe };
}

/**
 * Lot types: towers in the core, mid-rise around it, houses at the edge; park, plaza, and a civic
 * church unless the tile has a signature landmark.
 */
function assignTypes(cls, lots, H, signed) {
  // Types: towers in the core, mid-rise around it, houses at the edge; a park, a plaza, a civic
  // building.
  const free = lots.filter((l) => !l.type);
  const best = (ok, salt) => {
    let b = null, bv = -1;
    for (const l of free) {
      if (l.type || !ok(l)) {
        continue;
      }
      const h = H(l.id, salt);
      if (h > bv) {
        b = l;
        bv = h;
      }
    }
    return b;
  };
  if (free.length >= 4) {
    const park = best((l) => l.c > 0.2 && l.c < 0.7, 12);
    if (park) {
      park.type = "park";
    }
  }
  if (free.length > 12 && cls.core < 1) {
    const plaza = best((l) => l.c > 0.45 && l.c < 0.82, 14);
    if (plaza) {
      plaza.type = "plaza";
    }
  }
  if (cls.civic && free.length >= 8 && !signed) {
    const civ = best((l) => l.c > 0.3 && l.c < 0.75, 16);
    if (civ) {
      civ.type = "civic";
    }
  }
  assignRemainingTypes(cls, free, H);
}

/** Fill in every remaining block: park, core, mid-rise or houses by centrality. */
function assignRemainingTypes(cls, free, H) {
  for (const l of free) {
    if (l.type) {
      continue;
    }
    if (H(l.id, 13) < cls.park) {
      l.type = "park";
    } else if (l.c > cls.core && H(l.id, 15) < 0.9) {
      l.type = "core";
    } else if (l.c > cls.mid) {
      l.type = "mid";
    } else {
      l.type = "res";
    }
  }
}

/** Parcels of a block (half size bh): 1 whole, 2 split along A, 3 split along B, 4 a 2x2 grid. */
export function parcels(split, bh) {
  if (split === 1) {
    return [{ u: 0, v: 0, a: bh, b: bh, k: 0 }];
  }
  if (split === 2) {
    return [-1, 1].map((sg, k) => ({ u: (sg * bh) / 2, v: 0, a: bh / 2, b: bh, k }));
  }
  if (split === 3) {
    return [-1, 1].map((sg, k) => ({ u: 0, v: (sg * bh) / 2, a: bh, b: bh / 2, k }));
  }
  const out = [];
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      out.push({ u: (su * bh) / 2, v: (sv * bh) / 2, a: bh / 2, b: bh / 2, k: out.length });
    }
  }
  return out;
}

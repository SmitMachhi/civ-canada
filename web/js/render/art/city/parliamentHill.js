// Parliament Hill on the capital's tile: the lawn running to the street and the river bluff
// behind (hillGrounds.js), the Library of Parliament, the Centre Block and the Peace Tower.
import { drawCentreBlock } from "./centreBlock.js";
import { hillGroundItems, paintHillGround } from "./hillGrounds.js";
import { iso } from "./iso.js";
import { drawLibrary } from "./parliamentLibrary.js";
import { drawPeaceTower } from "./peaceTower.js";

/**
 * The hill's unit q and its ground: a square of half size `half` round the hex centre, and the
 * lawn running from it along A (km).
 */
export function hillExtent(R, Rpx) {
  // grows a bit when zoomed out, to stay legible
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return {
    q, half: q * 2.9, lawnFrom: q * 2.9, lawnTo: Math.min(R * 0.78, q * 8.5), lawnHalf: q * 1.05,
  };
}

/** True when the street block at (u, v) with pitch L falls on the hill's ground. */
export function reservedByHill(u, v, L, C) {
  const h = L * 0.5;
  const inSq = Math.abs(u) - h < C.half && Math.abs(v) - h < C.half;
  const inLawn = u + h > C.lawnFrom && u - h < C.lawnTo && Math.abs(v) - h < C.lawnHalf;
  return inSq || inLawn;
}

/** Items to draw in depth order for the hill: [{y, draw()}]. */
export function hillItems(p, C) {
  const q = C.q;
  const items = hillGroundItems(p, C);
  // the library behind the Centre Block, toward the river
  const [lx, ly] = iso(-q * 1.85, 0);
  items.push({ y: ly, draw: () => drawLibrary(p, lx, ly, q) });
  items.push({ y: 0, draw: () => drawCentreBlock(p, q) });
  // the Peace Tower on the axis, standing forward of the facade toward the lawn
  const [tx, ty] = iso(q * 1.07, 0);
  items.push({ y: ty, draw: () => drawPeaceTower(p, tx, ty, q) });
  return items;
}

/** The signature piece (city/signature.js): a low skyline round the hill. */
export const parliamentHill = {
  extent: hillExtent, reserved: reservedByHill, ground: paintHillGround, items: hillItems,
  skyline: 0.24,
};

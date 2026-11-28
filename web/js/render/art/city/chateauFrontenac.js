// The Château Frontenac on Québec's tile: four brick wings round a courtyard under steep copper
// roofs, the tall central tower rising out of them (chateauTower.js), round turrets with conical
// copper caps at the corners, on Cap Diamant with the Dufferin Terrace boardwalk along the cliff
// edge toward the river (chateauGrounds.js).
import { BRICK, brickBlock, chimneys, dormers } from "./chateauBlock.js";
import { chateauGroundItems, paintChateauGround } from "./chateauGrounds.js";
import { drawTower } from "./chateauTower.js";
import { P, iso } from "./iso.js";
import { turret } from "./turret.js";

function extent(R, Rpx) {
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return { q, half: q * 2.5, front: q * 2.5 + q * 1.5 };
}

/** The château's square and, in front of it, the terrace and the cliff (no street blocks). */
const reserved = (u, v, L, C) => {
  const h = L / 2;
  return Math.abs(v) - h < C.half && u - h < C.front && u + h > -C.half;
};

/** The château (one item, drawn back to front inside), the terrace kiosks and the trees. */
function items(p, C) {
  return [{ y: 0, draw: () => drawChateau(p, C.q) }, ...chateauGroundItems(p, C)];
}

export const chateauFrontenac = {
  extent, reserved, ground: paintChateauGround, items, skyline: 0.26,
};

// Wings in q units: centre (u, v), half sizes (a, b), wall height h, roof rise r.
const BACK = { u: -1.25, v: 0, a: 0.45, b: 1.75, h: 1.1, r: 0.7 };
const RIGHT = { u: 0.05, v: -1.45, a: 1.3, b: 0.42, h: 1.0, r: 0.65 };
const LEFT = { u: 0.05, v: 1.45, a: 1.3, b: 0.42, h: 1.0, r: 0.65 };
const RIVER = { u: 1.1, v: 0, a: 0.4, b: 1.0, h: 0.85, r: 0.55 };

/** Back to front: the far wings, the tower in the courtyard, the near wings and their turrets. */
function drawChateau(p, q) {
  wing(p, q, RIGHT);
  wing(p, q, BACK);
  round(p, q, 1.45, -1.65, 0.3);
  drawTower(p, ...iso(-0.35 * q, 0), q);
  wing(p, q, RIVER);
  round(p, q, 1.58, 0, 0.22);
  wing(p, q, LEFT);
  round(p, q, -1.4, 1.8, 0.27);
  round(p, q, 1.45, 1.65, 0.38);
}

/** One wing: the block, dormers on its two front roof slopes and chimneys on the ridge. */
function wing(p, q, t) {
  const [x, y] = iso(t.u * q, t.v * q);
  const k = brickBlock(p, x, y, q, { a: t.a * q, b: t.b * q, h: t.h * q, r: t.r * q, rows: 3 });
  const n = Math.round((2 * Math.max(t.a, t.b)) / 0.6);
  if (t.b >= t.a) {
    dormers(p, [k.E, k.S], [k.A, k.B], n, q);
    dormers(p, [k.S, k.W], [k.B, k.B], 1, q);
  } else {
    dormers(p, [k.W, k.S], [k.A, k.B], n, q);
    dormers(p, [k.S, k.E], [k.B, k.B], 1, q);
  }
  chimneys(p, k, [0.2, 0.8], q);
}

/** A round corner turret at ground (u, v) q, radius r q, under a conical copper cap. */
function round(p, q, u, v, r) {
  const [x, y] = iso(u * q, v * q);
  turret(p, x, y, Math.max(r * q, p.px(1.2)), (0.95 + r) * q, (0.5 + r * 1.2) * q, BRICK,
    P.copper);
}

// The Château Frontenac's central tower: a tall square brick shaft, a band of pale stone corbels
// under the eaves, round tourelles on the corners and a steep copper pyramid roof with dormers.
import { css, shade } from "../../../color.js";
import { BRICK, TRIM, brickBlock, dormers } from "./chateauBlock.js";
import { onFace } from "./gothic.js";
import { P, fillPoly, foot } from "./iso.js";

/**
 * The tower standing at screen (x, y); q is the château's unit. Heights stay in q (no px floors)
 * so the finial stays under the city's name plate when zoomed out (banner/place.js).
 */
export function drawTower(p, x, y, q) {
  const a = Math.max(q * 0.46, p.px(1.6)), h = q * 2.85, r = q * 1.5;
  const k = brickBlock(p, x, y, q, { a, b: a, h, r, rows: 6 });
  const g = p.g;
  if (p.detail >= 1) {
    const [, E, S, W] = foot(x, y, a, a);
    for (const [A, B, dim] of [[W, S, 0], [S, E, -0.3]]) {
      onFace(g, A, B, (len) => {
        g.fillStyle = css(shade(TRIM, dim));
        g.fillRect(0, -h, len, q * 0.2);
      });
    }
    dormers(p, [k.S, k.W], [k.B, k.B], 1, q, 1.5);
    dormers(p, [k.E, k.S], [k.A, k.A], 1, q, 1.5);
    for (const c of [k.W, k.E, k.S]) {
      tourelle(p, c, q);
    }
  }
  // the finial on the roof's point
  g.beginPath();
  g.moveTo(k.A[0], k.A[1] + q * 0.05);
  g.lineTo(k.A[0], k.A[1] - q * 0.2);
  g.strokeStyle = "rgba(50,40,30,.9)";
  g.lineWidth = Math.max(p.px(0.6), q * 0.05);
  g.stroke();
}

/** A small round turret corbelled out from a top corner c: a brick drum under a copper cone. */
function tourelle(p, [x, y], q) {
  const g = p.g, r = Math.max(q * 0.13, p.px(0.8)), d = q * 0.36, hr = q * 0.6;
  g.fillStyle = css(BRICK);
  g.fillRect(x - r, y - q * 0.08, r, d);
  g.fillStyle = css(shade(BRICK, -0.32));
  g.fillRect(x, y - q * 0.08, r, d);
  g.fillStyle = css(TRIM);
  g.fillRect(x - r, y - q * 0.1, r * 2, q * 0.06);
  fillPoly(g, [[x - r * 1.25, y - q * 0.08], [x, y - q * 0.08], [x, y - q * 0.08 - hr]],
    css(shade(P.copper, 0.1)));
  fillPoly(g, [[x, y - q * 0.08], [x + r * 1.25, y - q * 0.08], [x, y - q * 0.08 - hr]],
    css(shade(P.copper, -0.3)));
}

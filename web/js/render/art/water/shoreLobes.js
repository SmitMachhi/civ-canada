// Corner lobes: wedge fills in the neighbour's colour where the smoothed shore cuts into a hex.
import { LAKE_CSS, WATER_LAKE } from "./ids.js";

/**
 * The fill used for a water cell's colour next to the shore (lakes use the lake colour, see
 * drawWaterGlyphs).
 */
const waterFill = (w, j) => (w.water[j] === WATER_LAKE ? LAKE_CSS : w.colors[j]);

export function shoreLobes(ctx, w, cells, G) {
  const { grid, water } = w;
  const K = grid.corners;
  const toLand = new Map(), toWater = new Map();
  const gr = 1.03;
  const wedge = (map, colour, x, y, d) => {
    let P = map.get(colour);
    if (!P) {
      map.set(colour, (P = new Path2D()));
    }
    const a = K[d], b = K[(d + 1) % 6];
    P.moveTo(x, y);
    P.lineTo(x + a[0] * gr, y + a[1] * gr);
    P.lineTo(x + b[0] * gr, y + b[1] * gr);
    P.closePath();
  };
  for (const i of cells) {
    const m = water[i] ? G.wMask[i] : G.lMask[i];
    if (!m) {
      continue;
    }
    const x = grid.cx(i), y = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      if (!(m & (1 << d))) {
        continue;
      }
      const j = grid.neighbour(i, d);
      if (water[i]) {
        wedge(toLand, w.colors[j], x, y, d);
      } else {
        wedge(toWater, waterFill(w, j), x, y, d);
      }
    }
  }
  for (const [map, region] of [[toLand, G.landRegion], [toWater, G.waterRegion]]) {
    if (!map.size) {
      continue;
    }
    ctx.save();
    ctx.clip(region, "evenodd");
    for (const [colour, P] of map) {
      ctx.fillStyle = colour;
      ctx.fill(P);
    }
    ctx.restore();
  }
}

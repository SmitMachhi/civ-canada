// Per-cell water glyph shapes: the lake fill, the shelf glow, wave crests and glints.
import { hash01 } from "../../../hex.js";
import { WATER_LAKE, WATER_OCEAN } from "./ids.js";

/**
 * One colour for the whole lake (grown a little so no seam shows), darker toward the middle by soft
 * blobs.
 */
export function addLake(P, grid, i, x, y, d) {
  const K = grid.corners;
  P.lakes.moveTo(x + K[0][0] * 1.03, y + K[0][1] * 1.03);
  for (let k = 1; k < 6; k++) {
    P.lakes.lineTo(x + K[k][0] * 1.03, y + K[k][1] * 1.03);
  }
  P.lakes.closePath();
  P.nLake++;
  if (d >= 2) {
    P.deep.push(x, y, d >= 3 ? 0.22 : 0.13);
  }
}

export function addShelf(P, w, i, x, y, drawn) {
  const { grid, water } = w;
  const K = grid.corners;
  for (let d = 0; d < 6; d++) {
    const j = grid.neighbour(i, d);
    if (j < 0 || water[j] !== WATER_OCEAN) {
      continue;
    }
    if (!drawn.has(j)) {
      continue; // the glow spills onto that neighbour: only where it is drawn too
    }
    P.shelf.moveTo(x + K[d][0], y + K[d][1]);
    P.shelf.lineTo(x + K[(d + 1) % 6][0], y + K[(d + 1) % 6][1]);
    P.nShelf++;
  }
}

export function addCrests(P, R, i, x, y, wt, close) {
  const crests = P.crests;
  let nC = 1;
  if (close && hash01(i, 301) < 0.3) {
    nC = 2;
  }
  const p = close ? 0.62 : 0.42;
  for (let k = 0; k < nC; k++) {
    if (hash01(i, 302 + k) > p) {
      continue;
    }
    const cx = x + (hash01(i, 310 + k) - 0.5) * R * 1.0;
    const cy = y + (hash01(i, 320 + k) - 0.5) * R * 0.9;
    const wl = R * (wt === WATER_LAKE ? 0.16 : 0.24) * (0.75 + hash01(i, 330 + k) * 0.5);
    if (hash01(i, 340 + k) < 0.5) {
      crests.moveTo(cx - wl / 2, cy + wl * 0.06);
      crests.quadraticCurveTo(cx, cy - wl * 0.28, cx + wl / 2, cy + wl * 0.06);
    } else {
      crests.moveTo(cx - wl / 2, cy);
      crests.quadraticCurveTo(cx - wl / 4, cy - wl * 0.2, cx, cy);
      crests.quadraticCurveTo(cx + wl / 4, cy - wl * 0.2, cx + wl / 2, cy);
    }
    P.nCrest++;
  }
}

/** A four-pointed sparkle. */
export function addGlint(P, R, i, x, y, px) {
  const glints = P.glints;
  const gx = x + (hash01(i, 351) - 0.5) * R * 0.9, gy = y + (hash01(i, 352) - 0.5) * R * 0.8;
  const gr = px(2.2 + hash01(i, 353) * 1.6);
  glints.moveTo(gx - gr, gy);
  glints.quadraticCurveTo(gx, gy, gx, gy - gr * 0.7);
  glints.quadraticCurveTo(gx, gy, gx + gr, gy);
  glints.quadraticCurveTo(gx, gy, gx, gy + gr * 0.7);
  glints.quadraticCurveTo(gx, gy, gx - gr, gy);
  P.nGlint++;
}

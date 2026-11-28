// Per-world geometry computed once: hill shading, province colours (neighbours differ) and the
// border segments of provinces, the nation and the coast.
import { PROVINCE_PALETTE } from "../color.js";
import { FOREIGN, WATER } from "./owner.js";

// Hill-shading: light from the north-west, from neighbour elevation differences (m per km).
export function hillShade(grid, water, elev) {
  const n = grid.size;
  const shadeK = new Float32Array(n);
  const e = (j, fallback) => (j < 0 || water[j] ? fallback : elev[j]);
  for (let i = 0; i < n; i++) {
    if (water[i]) {
      continue;
    }
    const z = elev[i];
    const dzx = e(grid.neighbour(i, 0), z) - e(grid.neighbour(i, 3), z);
    const north = (e(grid.neighbour(i, 4), z) + e(grid.neighbour(i, 5), z)) / 2;
    const south = (e(grid.neighbour(i, 1), z) + e(grid.neighbour(i, 2), z)) / 2;
    const illum = dzx / (2 * grid.W) + (south - north) / (3 * grid.R);
    shadeK[i] = Math.max(-0.32, Math.min(0.32, illum * 0.03));
  }
  return shadeK;
}

// Province colours: greedy graph colouring so neighbours differ.
export function provinceColors(grid, owner, nProvinces) {
  const n = grid.size;
  const adj = Array.from({ length: nProvinces }, () => new Set());
  for (let i = 0; i < n; i++) {
    if (owner[i] < 0) {
      continue;
    }
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && owner[j] >= 0 && owner[j] !== owner[i]) {
        adj[owner[i]].add(owner[j]);
        adj[owner[j]].add(owner[i]);
      }
    }
  }
  const P = PROVINCE_PALETTE;
  const provinceColor = new Array(nProvinces);
  const order = [...Array(nProvinces).keys()].sort((a, b) => adj[b].size - adj[a].size);
  for (const s of order) {
    const used = new Set([...adj[s]].map((t) => provinceColor[t]).filter(Boolean));
    let k = (s * 5) % P.length;
    for (let m = 0; m < P.length && used.has(P[k]); m++) {
      k = (k + 1) % P.length;
    }
    provinceColor[s] = P[k];
  }
  return provinceColor;
}

// Border segments, grouped for batched drawing: per-province bands (the edge and its inset copy),
// province lines, nation lines and coast lines.
export function borderSegments(grid, owner) {
  const n = grid.size;
  const bands = new Map(); // provinceIdx -> [x0,y0,x1,y1, ix0,iy0,ix1,iy1, ...]
  const provinceLines = [], nationLines = [], coastLines = [];
  const INSET = 0.16;
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (o < 0) {
      continue;
    }
    const cx = grid.cx(i), cy = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      const oj = j < 0 ? WATER : owner[j];
      if (oj === o) {
        continue;
      }
      const [ax, ay] = grid.corners[d];
      const [bx, by] = grid.corners[(d + 1) % 6];
      const seg = [cx + ax, cy + ay, cx + bx, cy + by];
      if (!bands.has(o)) {
        bands.set(o, []);
      }
      bands.get(o).push(...seg, cx + ax * (1 - INSET), cy + ay * (1 - INSET),
        cx + bx * (1 - INSET), cy + by * (1 - INSET));
      if (oj >= 0) {
        if (j > i) {
          provinceLines.push(...seg);
        }
      } else if (oj === FOREIGN) {
        nationLines.push(...seg);
      } else {
        coastLines.push(...seg);
      }
    }
  }
  return { bands, provinceLines, nationLines, coastLines };
}

// Foreign coasts too (for foam around the neighbouring countries).
export function foreignCoastLines(grid, owner) {
  const foreignCoast = [];
  for (let i = 0; i < grid.size; i++) {
    if (owner[i] !== FOREIGN) {
      continue;
    }
    const cx = grid.cx(i), cy = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j < 0 || owner[j] !== WATER) {
        continue;
      }
      const [ax, ay] = grid.corners[d];
      const [bx, by] = grid.corners[(d + 1) % 6];
      foreignCoast.push(cx + ax, cy + ay, cx + bx, cy + by);
    }
  }
  return foreignCoast;
}

// Province name labels: for each province an anchor at the hex farthest from its border (BFS), an
// angle from the PCA of the hex centres of that part of the province (clamped to ±35°), and a font
// size (km) that fits the province's extent.
import { anchors, borderDistance, partShape } from "./labelAnchors.js";

// Province-name letter spacing (fraction of the font size); map.js draws with the same values.
export const LABEL_FONT = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const LABEL_SPACING = 0.32;

/** The label of province s anchored at hex a. */
function provinceLabel(w, s, a, dist, seen) {
  const { grid } = w;
  const { provinces } = w.raw;
  const { vxx, vyy, vxy, angle } = partShape(w, s, a, seen);
  // Extents along/across the text direction (uniform spread: length ≈ 3.46 σ), plus a hex's own
  // size.
  const across = (ang) => {
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const v = vxx * uy * uy - 2 * vxy * ux * uy + vyy * ux * ux;
    return 3.46 * Math.sqrt(Math.max(v, 0)) + grid.W;
  };
  const depth = (dist[a] + 0.7) * 2 * grid.H; // how thick the province is at the anchor
  const name = provinces[s].name.toUpperCase();
  // Try the PCA angle (slightly preferred), horizontal and halfway; keep the largest text that
  // stays inside.
  const tries = [angle, 0, angle / 2]
    .filter((t, k, arr) => arr.findIndex((u) => Math.abs(u - t) < 0.03) === k);
  const bestFit = (text) => {
    let pick = null;
    for (const ang of tries) {
      const f = fitAlong(w, s, a, ang, text, Math.min(0.62 * across(ang), 0.75 * depth, 150));
      const score = f.size * (ang === angle ? 1.1 : 1);
      if (!pick || score > pick.score) {
        pick = { ...f, text, angle: ang, score };
      }
    }
    return pick;
  };
  let pick = bestFit(name);
  // Names that cannot be set at a readable size fall back to the abbreviation (capped, so it stays
  // modest).
  if (pick.size < 18 && provinces[s].abbr) {
    pick = bestFit(provinces[s].abbr);
    pick.size = Math.min(pick.size, 40);
  }
  return {
    province: s, text: pick.text, abbr: pick.text !== name, x: pick.x, y: pick.y, angle: pick.angle,
    size: pick.size, depth: dist[a],
  };
}

export function computeProvinceLabels(w) {
  const dist = borderDistance(w);
  const best = anchors(w, dist);
  const labels = [];
  const seen = new Uint8Array(w.grid.size);
  for (let s = 0; s < w.raw.provinces.length; s++) {
    const a = best[s];
    if (a < 0) {
      continue;
    }
    labels.push(provinceLabel(w, s, a, dist, seen));
  }
  return labels;
}

let measureCtx = null;
/**
 * Width of `text` in em at LABEL_FONT with LABEL_SPACING between letters (falls back to an
 * estimate).
 */
function labelEm(text) {
  try {
    measureCtx ??= document.createElement("canvas").getContext("2d");
    measureCtx.font = `100px ${LABEL_FONT}`;
    let wsum = 0;
    for (const ch of text) {
      wsum += measureCtx.measureText(ch).width;
    }
    return wsum / 100 + LABEL_SPACING * (text.length - 1);
  } catch {
    return text.length * 1.02;
  }
}

// Fit `text` on a baseline through hex `a` at angle `ang`, staying inside province `s`: walk the
// baseline (and two parallel lines at ± half the cap height) both ways until the province ends,
// re-centre on the free run and size the text to ~92% of it. Iterates because the cap height
// depends on the size.
function fitAlong(w, s, a, ang, text, cap) {
  const { grid } = w, owner = w.raw.owner;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  const em = labelEm(text);
  const step = grid.H * 0.25;
  const inside = (x, y) => {
    const i = grid.cellAt(x, y);
    return i >= 0 && owner[i] === s;
  };
  const run = (x, y, dir) => {
    let t = 0;
    while (t < 4000 && inside(x + ux * (t + step) * dir, y + uy * (t + step) * dir)) {
      t += step;
    }
    return t;
  };
  let x = grid.cx(a), y = grid.cy(a), size = cap;
  for (let it = 0; it < 4; it++) {
    const h = 0.36 * size; // half the cap height of a serif capital
    let lo = Infinity, hi = Infinity;
    for (const off of [0, -h, h]) {
      const px = x + nx * off, py = y + ny * off;
      if (!inside(px, py)) {
        if (off === 0) {
          lo = hi = 0;
        }
        continue;
      }
      lo = Math.min(lo, run(px, py, -1));
      hi = Math.min(hi, run(px, py, 1));
    }
    const len = lo + hi + grid.H * 0.6; // a little slack for the half hex at each end
    const shift = (hi - lo) / 2;
    x += ux * shift; y += uy * shift;
    size = Math.min(cap, (0.92 * len) / em);
  }
  return { x, y, size };
}

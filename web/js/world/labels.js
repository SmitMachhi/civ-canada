// Province name labels: for each province an anchor at the hex farthest from its border (BFS), an
// angle from the PCA of the hex centres of that part of the province (clamped to ±35°), and a font
// size (km) that fits the province's extent.

// Province-name letter spacing (fraction of the font size); map.js draws with the same values.
export const LABEL_FONT = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const LABEL_SPACING = 0.32;

/** Hex steps from each land cell to its province's border (0 on the border, -1 off land). */
function borderDistance(w) {
  const { grid } = w;
  const { owner } = w.raw;
  const n = grid.size;
  const dist = new Int16Array(n).fill(-1);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;
  for (let i = 0; i < n; i++) {
    if (owner[i] < 0) continue;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j < 0 || owner[j] !== owner[i]) { dist[i] = 0; queue[qt++] = i; break; }
    }
  }
  while (qh < qt) {
    const i = queue[qh++];
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && dist[j] < 0 && owner[j] === owner[i]) {
        dist[j] = dist[i] + 1;
        queue[qt++] = j;
      }
    }
  }
  return dist;
}

/** The deepest hex of each province; a rough centroid breaks ties between equally deep hexes. */
function anchors(w, dist) {
  const { grid } = w;
  const { owner, provinces } = w.raw;
  const n = grid.size, np = provinces.length;
  const cxs = new Float64Array(np), cys = new Float64Array(np), cnt = new Int32Array(np);
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (o < 0) continue;
    cxs[o] += grid.cx(i); cys[o] += grid.cy(i); cnt[o]++;
  }
  const best = new Int32Array(np).fill(-1);
  const score = (i) => {
    const o = owner[i];
    return dist[i] * 1e6 - Math.hypot(grid.cx(i) - cxs[o] / cnt[o], grid.cy(i) - cys[o] / cnt[o]);
  };
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (o < 0) continue;
    if (best[o] < 0 || score(i) > score(best[o])) best[o] = i;
  }
  return best;
}

/**
 * PCA over the connected part of province s that holds the anchor a (one island, not all):
 * {vxx, vyy, vxy, angle}, the angle clamped to ±35° and 0 for roundish parts.
 */
function partShape(w, s, a, seen) {
  const { grid } = w;
  const { owner } = w.raw;
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, m = 0;
  const part = [a];
  seen[a] = 1;
  for (let k = 0; k < part.length; k++) {
    const i = part[k];
    const x = grid.cx(i), y = grid.cy(i);
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; m++;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && !seen[j] && owner[j] === s) { seen[j] = 1; part.push(j); }
    }
  }
  const mx = sx / m, my = sy / m;
  const vxx = sxx / m - mx * mx, vyy = syy / m - my * my, vxy = sxy / m - mx * my;
  const tr = vxx + vyy, det = vxx * vyy - vxy * vxy;
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
  const l1 = tr / 2 + disc, l2 = Math.max(tr / 2 - disc, 1);
  let angle = 0.5 * Math.atan2(2 * vxy, vxx - vyy);
  if (angle > Math.PI / 2) angle -= Math.PI;
  if (angle < -Math.PI / 2) angle += Math.PI;
  if (l1 / l2 < 1.6) angle = 0; // roundish provinces read best horizontal
  const lim = (35 * Math.PI) / 180;
  angle = Math.max(-lim, Math.min(lim, angle));
  return { vxx, vyy, vxy, angle };
}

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
      if (!pick || score > pick.score) pick = { ...f, text, angle: ang, score };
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
    if (a < 0) continue;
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
    for (const ch of text) wsum += measureCtx.measureText(ch).width;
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
    while (t < 4000 && inside(x + ux * (t + step) * dir, y + uy * (t + step) * dir)) t += step;
    return t;
  };
  let x = grid.cx(a), y = grid.cy(a), size = cap;
  for (let it = 0; it < 4; it++) {
    const h = 0.36 * size; // half the cap height of a serif capital
    let lo = Infinity, hi = Infinity;
    for (const off of [0, -h, h]) {
      const px = x + nx * off, py = y + ny * off;
      if (!inside(px, py)) { if (off === 0) lo = hi = 0; continue; }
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

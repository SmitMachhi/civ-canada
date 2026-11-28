// Where a province's label stands: each hex's depth from the border, each province's deepest
// hex, and the shape (PCA) of the part of the province around it.

/** Hex steps from each land cell to its province's border (0 on the border, -1 off land). */
export function borderDistance(w) {
  const { grid } = w;
  const { owner } = w.raw;
  const n = grid.size;
  const dist = new Int16Array(n).fill(-1);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;
  for (let i = 0; i < n; i++) {
    if (owner[i] < 0) {
      continue;
    }
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j < 0 || owner[j] !== owner[i]) {
        dist[i] = 0;
        queue[qt++] = i;
        break;
      }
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
export function anchors(w, dist) {
  const { grid } = w;
  const { owner, provinces } = w.raw;
  const n = grid.size, np = provinces.length;
  const cxs = new Float64Array(np), cys = new Float64Array(np), cnt = new Int32Array(np);
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (o < 0) {
      continue;
    }
    cxs[o] += grid.cx(i); cys[o] += grid.cy(i); cnt[o]++;
  }
  const best = new Int32Array(np).fill(-1);
  const score = (i) => {
    const o = owner[i];
    return dist[i] * 1e6 - Math.hypot(grid.cx(i) - cxs[o] / cnt[o], grid.cy(i) - cys[o] / cnt[o]);
  };
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (o < 0) {
      continue;
    }
    if (best[o] < 0 || score(i) > score(best[o])) {
      best[o] = i;
    }
  }
  return best;
}

/**
 * PCA over the connected part of province s that holds the anchor a (one island, not all):
 * {vxx, vyy, vxy, angle}, the angle clamped to ±35° and 0 for roundish parts.
 */
export function partShape(w, s, a, seen) {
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
      if (j >= 0 && !seen[j] && owner[j] === s) {
        seen[j] = 1;
        part.push(j);
      }
    }
  }
  const mx = sx / m, my = sy / m;
  const vxx = sxx / m - mx * mx, vyy = syy / m - my * my, vxy = sxy / m - mx * my;
  const tr = vxx + vyy, det = vxx * vyy - vxy * vxy;
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
  const l1 = tr / 2 + disc, l2 = Math.max(tr / 2 - disc, 1);
  let angle = 0.5 * Math.atan2(2 * vxy, vxx - vyy);
  if (angle > Math.PI / 2) {
    angle -= Math.PI;
  }
  if (angle < -Math.PI / 2) {
    angle += Math.PI;
  }
  if (l1 / l2 < 1.6) {
    angle = 0; // roundish provinces read best horizontal
  }
  const lim = (35 * Math.PI) / 180;
  angle = Math.max(-lim, Math.min(lim, angle));
  return { vxx, vyy, vxy, angle };
}

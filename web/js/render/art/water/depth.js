// Shore distance per water cell (cached per world): which neighbours are land, and how many hex
// steps away the nearest land is.

// mask[i]: bit d set when water cell i has a LAND neighbour in direction d. dist[i]: hex steps from
// water cell i to the nearest land (1 = on the shore), capped at 4; 0 for land.
const shoreCache = new WeakMap();

export function shoreInfo(w) {
  let info = shoreCache.get(w);
  if (info && info.water === w.water) {
    return info;
  }
  const { grid, water } = w;
  const n = grid.size;
  const mask = new Uint8Array(n), dist = new Uint8Array(n);
  let front = [];
  for (let i = 0; i < n; i++) {
    if (!water[i]) {
      continue;
    }
    let m = 0;
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && !water[j]) {
        m |= 1 << d;
      }
    }
    mask[i] = m;
    if (m) {
      dist[i] = 1;
      front.push(i);
    }
  }
  for (let step = 2; step <= 4 && front.length; step++) {
    const next = [];
    for (const i of front) {
      for (let d = 0; d < 6; d++) {
        const j = grid.neighbour(i, d);
        if (j >= 0 && water[j] && !dist[j]) {
          dist[j] = step;
          next.push(j);
        }
      }
    }
    front = next;
  }
  for (let i = 0; i < n; i++) {
    if (water[i] && !dist[i]) {
      dist[i] = 4;
    }
  }
  info = { water, mask, dist };
  shoreCache.set(w, info);
  return info;
}

// Shore smoothing: Chaikin corner cutting of a closed shoreline loop, and the loop bbox helper.
const CHAIKIN_ITERS = 3;

/** Chaikin corner cutting of a closed polygon, with water-side unit normals at every point. */
export function smoothLoop(xs, ys, at) {
  for (let it = 0; it < CHAIKIN_ITERS; it++) {
    const m = xs.length;
    const nx = new Array(2 * m), ny = new Array(2 * m), na = new Array(2 * m);
    for (let k = 0; k < m; k++) {
      const k1 = (k + 1) % m;
      nx[2 * k] = 0.75 * xs[k] + 0.25 * xs[k1];
      ny[2 * k] = 0.75 * ys[k] + 0.25 * ys[k1];
      nx[2 * k + 1] = 0.25 * xs[k] + 0.75 * xs[k1];
      ny[2 * k + 1] = 0.25 * ys[k] + 0.75 * ys[k1];
      na[2 * k] = at[k];
      na[2 * k + 1] = at[k1];
    }
    xs = nx;
    ys = ny;
    at = na;
  }
  const m = xs.length;
  const L = {
    x: Float64Array.from(xs), y: Float64Array.from(ys), at: Uint8Array.from(at),
    nx: new Float64Array(m), ny: new Float64Array(m), bbox: bboxOf(xs, ys, 0, m),
  };
  // Water-side unit normals: right of the direction of travel, (-ty, tx) with y down.
  for (let k = 0; k < m; k++) {
    const a = (k + m - 1) % m, b = (k + 1) % m;
    const tx = L.x[b] - L.x[a], ty = L.y[b] - L.y[a];
    const tl = Math.hypot(tx, ty) || 1;
    L.nx[k] = -ty / tl;
    L.ny[k] = tx / tl;
  }
  return L;
}

export function bboxOf(xs, ys, a, b) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = a; k < b; k++) {
    if (xs[k] < x0) {
      x0 = xs[k];
    }
    if (xs[k] > x1) {
      x1 = xs[k];
    }
    if (ys[k] < y0) {
      y0 = ys[k];
    }
    if (ys[k] > y1) {
      y1 = ys[k];
    }
  }
  return [x0, y0, x1, y1];
}

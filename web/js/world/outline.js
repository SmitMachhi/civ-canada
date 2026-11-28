// A province by reference, and its outline (for the selection highlight).

/**
 * Index in world.provinces of a reference (index, pruid, abbr with or without dots, postal code
 * or name, in any case, {index|abbr|pruid}), or -1.
 */
export function provinceIndex(w, ref) {
  if (ref == null) {
    return -1;
  }
  const provinces = w.raw.provinces;
  if (typeof ref === "number") {
    return ref >= 0 && ref < provinces.length ? ref : -1;
  }
  if (typeof ref === "object") {
    if (Number.isInteger(ref.index)) {
      return provinceIndex(w, ref.index);
    }
    ref = ref.abbr ?? ref.pruid ?? null;
    if (ref == null) {
      return -1;
    }
  }
  const s = String(ref), low = s.toLowerCase(), same = (t) => String(t).toLowerCase() === low;
  // "BC", "PEI", "QC": the abbreviation without dots or spaces, or the postal code.
  const code = (t) => String(t ?? "").toLowerCase().replace(/[.\s]/g, "");
  const bare = code(s);
  return provinces.findIndex((p) => p.pruid === s || same(p.abbr) || same(p.name)
    || (bare && (code(p.abbr) === bare || code(p.postal) === bare)));
}

const key = (x, y) => `${Math.round(x * 20)},${Math.round(y * 20)}`;

// Boundary edges of province s, each running clockwise around its cell (corner d → d + 1), so they
// chain head to tail; `from` maps a start corner to its edges.
function boundaryEdges(w, s) {
  const { grid } = w;
  const owner = w.raw.owner;
  const from = new Map();
  const edges = [];
  for (let i = 0; i < grid.size; i++) {
    if (owner[i] !== s) {
      continue;
    }
    const cx = grid.cx(i), cy = grid.cy(i);
    for (let d = 0; d < 6; d++) {
      const j = grid.neighbour(i, d);
      if (j >= 0 && owner[j] === s) {
        continue;
      }
      const [ax, ay] = grid.corners[d], [bx, by] = grid.corners[(d + 1) % 6];
      const e = { ax: cx + ax, ay: cy + ay, bx: cx + bx, by: cy + by, used: false };
      edges.push(e);
      const k = key(e.ax, e.ay);
      if (!from.has(k)) {
        from.set(k, []);
      }
      from.get(k).push(e);
    }
  }
  return { edges, from };
}

/**
 * Closed outline loops of a province as flat [x0, y0, x1, y1, ...] arrays (km), plus a Path2D of
 * them. Cached.
 */
export function provinceOutline(w, s) {
  w.provinceOutlines ??= new Map();
  let o = w.provinceOutlines.get(s);
  if (o) {
    return o;
  }
  const { edges, from } = boundaryEdges(w, s);
  const loops = [];
  for (const e0 of edges) {
    if (e0.used) {
      continue;
    }
    const pts = [e0.ax, e0.ay];
    let e = e0;
    while (e && !e.used) {
      e.used = true;
      pts.push(e.bx, e.by);
      e = (from.get(key(e.bx, e.by)) || []).find((n) => !n.used);
    }
    loops.push(pts);
  }
  const path = new Path2D();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of loops) {
    path.moveTo(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) {
      path.lineTo(p[k], p[k + 1]);
      x0 = Math.min(x0, p[k]); y0 = Math.min(y0, p[k + 1]);
      x1 = Math.max(x1, p[k]); y1 = Math.max(y1, p[k + 1]);
    }
    path.closePath();
  }
  o = { loops, path, bbox: { x0, y0, x1, y1 } };
  w.provinceOutlines.set(s, o);
  return o;
}

// Road and rail network geometry: per-tile pieces between hex centres and edge midpoints, built
// once per network and culled to the view.

const H = Math.sqrt(3) / 2; // edge-midpoint distance in hex radii

const TILE_KM = 300;

const DIR_COS = [0, 1, 2, 3, 4, 5].map((d) => Math.cos((d * Math.PI) / 3));

const DIR_SIN = [0, 1, 2, 3, 4, 5].map((d) => Math.sin((d * Math.PI) / 3));

// the National Highway System and main-line rail from the region view in
export const ROAD_MIN_RPX = 10;

// major highways and secondary rail once hexes are big enough to read them
export const MAJOR_MIN_RPX = 18;

export const RAIL2_MIN_RPX = 18;

export const DETAIL_RPX = 30; // cobbles, centre dashes, sleepers

/** Direction 0..5 from cell a to its neighbour b, or -1. */
function dirTo(grid, a, b) {
  for (let d = 0; d < 6; d++) if (grid.neighbour(a, d) === b) return d;
  return -1;
}

/**
 * Build Path2D pieces for a list of links ([a, b, cls, ...]).
 * classes: the class values in drawing order; each tile gets one Path2D per class.
 * offsetOf(a, b) → km to shift the link sideways (0 = on the centre line). The shift goes to one
 * fixed physical side of the line (below it, leaning right), so it is the same seen from either end
 * and a run of links never swaps sides.
 */
function buildPieces(w, links, classes, offsetOf = null) {
  const { grid } = w;
  const R = grid.R;
  const byCell = new Map(); // cell → [{d, cls, vx, vy}]
  const add = (i, d, cls, vx, vy) => {
    let l = byCell.get(i);
    if (!l) byCell.set(i, (l = []));
    l.push({ d, cls, vx, vy });
  };
  for (const [a, b, cls] of links) {
    const d = dirTo(grid, a, b);
    if (d < 0) continue;
    const off = offsetOf ? offsetOf(a, b) : 0;
    let px = -DIR_SIN[d], py = DIR_COS[d];
    if (py + 0.3 * px < 0) { px = -px; py = -py; }
    add(a, d, cls, off * px, off * py);
    add(b, (d + 3) % 6, cls, off * px, off * py);
  }
  const tiles = new Map(); // "tx,ty" → {x0, y0, x1, y1, paths: {cls: Path2D}}
  for (const [i, list] of byCell) {
    const cx = grid.cx(i), cy = grid.cy(i);
    const key = `${Math.floor(cx / TILE_KM)},${Math.floor(cy / TILE_KM)}`;
    let t = tiles.get(key);
    if (!t) tiles.set(key, (t = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity,
        paths: {} }));
    t.x0 = Math.min(t.x0, cx - R); t.y0 = Math.min(t.y0, cy - R);
    t.x1 = Math.max(t.x1, cx + R); t.y1 = Math.max(t.y1, cy + R);
    for (const cls of classes) {
      const mine = list.filter((p) => p.cls === cls);
      if (!mine.length) continue;
      const p = t.paths[cls] || (t.paths[cls] = new Path2D());
      // end of a piece: the shared edge midpoint (+ the link's sideways shift); hub: the centre +
      // the mean shift
      const ends = mine.map((q) => [cx + R * H * DIR_COS[q.d] + q.vx,
          cy + R * H * DIR_SIN[q.d] + q.vy]);
      let hx = 0, hy = 0;
      for (const q of mine) { hx += q.vx; hy += q.vy; }
      hx = cx + hx / mine.length; hy = cy + hy / mine.length;
      if (mine.length === 2) {
        // a through road: one smooth curve, tangent to both links where it crosses the hex edges
        p.moveTo(ends[0][0], ends[0][1]);
        p.quadraticCurveTo(hx, hy, ends[1][0], ends[1][1]);
      } else {
        for (const e of ends) { p.moveTo(hx, hy); p.lineTo(e[0], e[1]); }
      }
    }
  }
  return [...tiles.values()];
}

/**
 * infrastructure.json → {roads: tiles, rail: tiles, roadLinks: Set, ports, airports, counts}.
 * Road classes: 0 National Highway System, 1 other highway. Rail tiers: 0 main, 1 other.
 */
export function prepareNetwork(w, infra) {
  const roads = Array.isArray(infra?.roads) ? infra.roads : [];
  const rail = Array.isArray(infra?.rail) ? infra.rail : [];
  const roadLinks = new Map(); // "a,b" → class
  for (const [a, b, cls] of roads) roadLinks.set(a < b ? `${a},${b}` : `${b},${a}`, cls);
  const R = w.grid.R;
  // Rail on a road link runs alongside it (a fifth of a hex to the side); elsewhere on the centre
  // line.
  const railOff = (a, b) => (roadLinks.has(a < b ? `${a},${b}` : `${b},${a}`) ? 0.2 * R : 0);
  return {
    roads: buildPieces(w, roads, [1, 0]),
    rail: buildPieces(w, rail, [1, 0], railOff),
    roadLinks,
    counts: { roads: roads.length, rail: rail.length },
  };
}

export function visibleTiles(tiles, vp, pad) {
  const out = [];
  for (const t of tiles) {
    if (t.x1 < vp.x0 - pad || t.x0 > vp.x1 + pad || t.y1 < vp.y0 - pad || t.y0 > vp.y1
        + pad) continue;
    out.push(t);
  }
  return out;
}

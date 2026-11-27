// Road and rail network geometry: per-tile pieces between hex centres and edge midpoints, built
// once per network and culled to the view.

const H = Math.sqrt(3) / 2; // edge-midpoint distance in hex radii

const TILE_KM = 300;

const DIR_COS = [0, 1, 2, 3, 4, 5].map((d) => Math.cos((d * Math.PI) / 3));

const DIR_SIN = [0, 1, 2, 3, 4, 5].map((d) => Math.sin((d * Math.PI) / 3));

// the National Highway System and main-line rail from the region view in
export const ROAD_MIN_RPX = 10;

// other highways and other rail (infrastructure.json class 1) only when zoomed in
export const MAJOR_MIN_RPX = 30;

export const RAIL2_MIN_RPX = 30;

export const DETAIL_RPX = 30; // cobbles, centre dashes, sleepers

/** Direction 0..5 from cell a to its neighbour b, or -1. */
function dirTo(grid, a, b) {
  for (let d = 0; d < 6; d++) {
    if (grid.neighbour(a, d) === b) {
      return d;
    }
  }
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
  const byCell = new Map(); // cell → [{d, cls, vx, vy}]
  const add = (i, d, cls, vx, vy) => {
    let l = byCell.get(i);
    if (!l) {
      byCell.set(i, (l = []));
    }
    l.push({ d, cls, vx, vy });
  };
  for (const [a, b, cls] of links) {
    const d = dirTo(grid, a, b);
    if (d < 0) {
      continue;
    }
    const off = offsetOf ? offsetOf(a, b) : 0;
    let px = -DIR_SIN[d], py = DIR_COS[d];
    if (py + 0.3 * px < 0) {
      px = -px;
      py = -py;
    }
    add(a, d, cls, off * px, off * py);
    add(b, (d + 3) % 6, cls, off * px, off * py);
  }
  return tilesFromCells(grid, byCell, classes);
}

/** Turn each cell's link list into the tile Path2D pieces they fall in. */
function tilesFromCells(grid, byCell, classes) {
  const R = grid.R;
  const tiles = new Map(); // "tx,ty" → {x0, y0, x1, y1, paths: {cls: Path2D}}
  for (const [i, list] of byCell) {
    const cx = grid.cx(i), cy = grid.cy(i);
    const key = `${Math.floor(cx / TILE_KM)},${Math.floor(cy / TILE_KM)}`;
    let t = tiles.get(key);
    if (!t) {
      tiles.set(key, (t = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity,
          paths: {} }));
    }
    t.x0 = Math.min(t.x0, cx - R); t.y0 = Math.min(t.y0, cy - R);
    t.x1 = Math.max(t.x1, cx + R); t.y1 = Math.max(t.y1, cy + R);
    for (const cls of classes) {
      const mine = list.filter((p) => p.cls === cls);
      if (!mine.length) {
        continue;
      }
      const p = t.paths[cls] || (t.paths[cls] = new Path2D());
      // end of a piece: the shared edge midpoint (+ the link's sideways shift); hub: the centre +
      // the mean shift
      const ends = mine.map((q) => [cx + R * H * DIR_COS[q.d] + q.vx,
          cy + R * H * DIR_SIN[q.d] + q.vy]);
      let hx = 0, hy = 0;
      for (const q of mine) {
        hx += q.vx;
        hy += q.vy;
      }
      hx = cx + hx / mine.length; hy = cy + hy / mine.length;
      strokeHex(p, mine.map((q) => q.d), ends, hx, hy);
    }
  }
  return [...tiles.values()];
}

/**
 * One hex of one class. Links pair off into through routes, the most opposite first (a straight
 * run, then a gentle bend): each pair is one smooth curve, tangent to both links where they cross
 * the hex edges, so a route reads as one winding line through a junction. A link left over is a
 * straight spoke to the hub.
 */
const turn = (a, b) => Math.min(Math.abs(a - b), 6 - Math.abs(a - b));

function strokeHex(p, dirs, ends, hx, hy) {
  const left = new Set(dirs.keys());
  for (const gap of [3, 2, 1]) {
    for (const i of [...left]) {
      if (!left.has(i)) {
        continue;
      }
      const j = [...left].find((k) => k !== i && turn(dirs[i], dirs[k]) === gap);
      if (j === undefined || (gap === 1 && dirs.length > 2)) {
        continue;
      }
      left.delete(i);
      left.delete(j);
      p.moveTo(ends[i][0], ends[i][1]);
      p.quadraticCurveTo(hx, hy, ends[j][0], ends[j][1]);
    }
  }
  for (const i of left) {
    p.moveTo(hx, hy);
    p.lineTo(ends[i][0], ends[i][1]);
  }
}

/**
 * infrastructure.json → {roads: tiles, rail: tiles, roadLinks: Set, ports, airports, counts}.
 * Road classes: 0 National Highway System or freeway, 1 other multi-lane highway.
 * Rail tiers: 0 main, 1 other.
 */
export function prepareNetwork(w, infra) {
  const roads = Array.isArray(infra?.roads) ? infra.roads : [];
  const rail = Array.isArray(infra?.rail) ? infra.rail : [];
  const roadLinks = new Map(); // "a,b" → class
  for (const [a, b, cls] of roads) {
    roadLinks.set(a < b ? `${a},${b}` : `${b},${a}`, cls);
  }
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
        + pad) {
      continue;
    }
    out.push(t);
  }
  return out;
}

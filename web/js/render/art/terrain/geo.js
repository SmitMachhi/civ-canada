// Lon/lat of a cell from the world projection, and the geography the art keys on: the latitude
// snowline and the meridian-aligned survey grid of the prairie farmland.

// Spherical Albers equal-area conic, Canada Albers 50/70/40/-96 (docs/DATA_CONTRACTS.md, C1
// "1. Projection"). Mirrors pipeline/core/geo.py CANADA_ALBERS, Albers and MapProjection; keep the
// two in sync.
export const RAD = Math.PI / 180;

export const ALBERS = (() => {
  const RE = 6371.0088, p1 = 50 * RAD, p2 = 70 * RAD, p0 = 40 * RAD;
  const n = (Math.sin(p1) + Math.sin(p2)) / 2;
  const c = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1);
  return { RE, n, c, rho0: (RE * Math.sqrt(c - 2 * n * Math.sin(p0))) / n, lon0: -96 };
})();

// The shipped grid's frame (data/interim/_world.json `projection`), used when world.json does not
// carry `projection`.
const SHIPPED_PROJ = {
  min_x: -2308.9906598172875, max_y: 4802.23203137776, margin: 200, grid: [25, 135, 132],
};

const geoTables = new WeakMap();

function geoTable(w) {
  let t = geoTables.get(w);
  if (t === undefined) {
    const raw = w.raw, g = w.grid, sp = SHIPPED_PROJ;
    const shipped = raw.margin === sp.margin && g.R === sp.grid[0] && g.cols === sp.grid[1]
      && g.rows === sp.grid[2];
    const p = raw.projection || (shipped ? sp : null);
    t = p ? { p, lon: new Float32Array(g.size).fill(NaN), lat: new Float32Array(g.size) } : null;
    geoTables.set(w, t);
  }
  return t;
}

/**
 * The geo table with cell i's lon/lat filled in, or null when the world has no known projection
 * (the dev gallery's synthetic worlds).
 */
export function geo(w, i) {
  const t = geoTable(w);
  if (t && Number.isNaN(t.lon[i])) {
    const { RE, n, c, rho0, lon0 } = ALBERS;
    const X = w.grid.cx(i) + t.p.min_x - t.p.margin, Y = t.p.max_y + t.p.margin - w.grid.cy(i);
    const dy = rho0 - Y, rho = Math.hypot(X, dy);
    const s = (c - ((rho * n) / RE) ** 2) / (2 * n);
    t.lon[i] = lon0 + Math.atan2(X, dy) / n / RAD;
    t.lat[i] = Math.asin(Math.max(-1, Math.min(1, s))) / RAD;
  }
  return t;
}

/**
 * Height (m) above which a range carries snow: about 3,000 m at 50°N in the southern Rockies,
 * falling with latitude to 1,000 m in the high Arctic. 3,000 m where the latitude is unknown.
 */
export function snowLine(w, i) {
  const t = geo(w, i);
  if (!t) {
    return 3000;
  }
  return Math.max(1000, Math.min(3000, 3000 - (t.lat[i] - 50) * 90));
}

// The Dominion Land Survey's square township grid covers the prairies, west of about 95.15°W (the
// Manitoba–Ontario boundary at Lake of the Woods); farmland east of it was surveyed in lots and
// concessions of many directions.
const SECTION_GRID_LON = -95.15;

/** True when cell i lies in section-grid country (false when the longitude is unknown). */
export function sectionGrid(w, i) {
  const t = geo(w, i);
  return !!t && t.lon[i] < SECTION_GRID_LON;
}

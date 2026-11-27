// Lon/lat of a cell from the world projection, and the regions the art keys on (Colorado Plateau,
// Great Basin, centre-pivot country).
import { hash01 } from "../../../hex.js";

// Albers equal-area conic of the pipeline (pipeline/core/geo.py Albers + MapProjection); keep in
// sync.
export const RAD = Math.PI / 180;

export const ALBERS = (() => {
  const RE = 6371.0088, p1 = 29.5 * RAD, p2 = 45.5 * RAD, p0 = 37.5 * RAD;
  const n = (Math.sin(p1) + Math.sin(p2)) / 2;
  const c = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1);
  return { RE, n, c, rho0: (RE * Math.sqrt(c - 2 * n * Math.sin(p0))) / n, lon0: -96 };
})();

// The shipped grid's projection (data/interim/_world.json), used when world.json does not carry
// `projection`.
const SHIPPED_PROJ = {
  min_x: -2350.109311515341, max_y: 1559.2228881834299, margin: 200, grid: [25, 117, 90],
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
 * The geo table with cell i's lon/lat filled in, or null when the world has no known projection.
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

/** Colorado Plateau (canyon country): the only place mesas and buttes are drawn. */
export function onPlateau(w, i) {
  const e = w.raw.elev[i];
  if (e < 1400 || e > 2400) return false; // tablelands, not the high ranges or the low desert
  const t = geo(w, i);
  if (!t) return hash01(i, 97) < 0.5; // synthetic worlds (the dev gallery): some high desert
  const lon = t.lon[i], lat = t.lat[i];
  return lat > 35.8 && lat < 38.6 && lon > -112.6 && lon < -107.8;
}

/**
 * The Great Basin (Nevada, western Utah, eastern Oregon and California): basin-and-range country.
 */
export function inGreatBasin(w, i) {
  const t = geo(w, i);
  if (!t) return false;
  const lon = t.lon[i], lat = t.lat[i];
  return lat > 36.2 && lat < 43.6 && lon > -120.3 && lon < -111.8;
}

/** Centre-pivot irrigation belongs to the dry High Plains and the West (west of ~98°W). */
export function pivotCountry(w, i) {
  const t = geo(w, i);
  return !t || t.lon[i] < -98;
}

// City View data model: everything the city screen and its map layer show, derived from
// cities.json, nation.json, lenses.json, world.json and resources.json. Pure functions over
// app.data / app.w (no DOM).
import { jobIndustries } from "./industries.js";

export { INDUSTRY, industryIcon, jobIndustries } from "./industries.js";

// Land-use groups shown as a hex's "tile yield" (world.json pct keys → group). Cover ids give the
// map colour.
export const LAND = [
  { key: "built", label: "Built-up", icon: "l-developed", cover: 9, keys: ["developed"] },
  { key: "farm", label: "Farmland", icon: "l-farmland", cover: 7, keys: ["crop"] },
  { key: "forest", label: "Forest", icon: "l-forest", cover: 3, keys: ["forest"] },
  { key: "open", label: "Open land", icon: null, cover: 4,
    keys: ["grass", "shrub", "wetland", "tundra"] },
];

const HEX_AREA = (R) => (3 * Math.sqrt(3) / 2) * R * R; // km² of one hex

function landOf(w, cell) {
  if (!w.pct) {
    return null;
  }
  let best = null, tot = 0;
  for (const g of LAND) {
    const v = g.keys.reduce((a, k) => a + (w.pct[k]?.[cell] || 0), 0);
    tot += v;
    if (!best || v > best.share) {
      best = { ...g, share: v };
    }
  }
  if (!best || tot <= 0) {
    return null;
  }
  return { ...best, share: best.share / 100 };
}

// Biggest first; a site with no size figure (null: Map 900A mines and fields) goes last, not as 0.
const bySizeNullLast = (a, b) => {
  const fa = Number.isFinite(a), fb = Number.isFinite(b);
  return fa && fb ? b - a : fb - fa;
};

// Resource sites of the city (resources.json items tagged with this cma), biggest first per type,
// and the hexes that hold them (cell -> [site]).
function citySites(resources, city) {
  const items = resources?.items || [];
  const typeById = new Map((resources?.types || []).map((t) => [t.id, t]));
  const sites = [];
  items.forEach((it, index) => {
    if (it.cma === city.id) {
      sites.push({ item: it, index, type: typeById.get(it.type) || null });
    }
  });
  const catRank = { energy: 0, mineral: 1, agri: 2 };
  sites.sort((a, b) => (catRank[a.type?.category] ?? 3) - (catRank[b.type?.category] ?? 3)
    || bySizeNullLast(a.item.value, b.item.value));
  const siteCells = new Map(); // cell -> [site]
  for (const s of sites) {
    if (s.item.cell == null) {
      continue;
    }
    if (!siteCells.has(s.item.cell)) {
      siteCells.set(s.item.cell, []);
    }
    siteCells.get(s.item.cell).push(s);
  }
  return { sites, siteCells };
}

// District plaques go on footprint hexes near the centre that have no resource site and no other
// city; the rest (small metros) sit in a row inside the city's own hex.
function freeHexes(w, city, footprint, siteCells) {
  const grid = w.grid;
  const cx = grid.cx(city.cell), cy = grid.cy(city.cell);
  // The city's banner stands over the hexes just north of it, so those come after the other near
  // hexes.
  const R = grid.R;
  const cost = (c) => {
    const dx = grid.cx(c) - cx, dy = grid.cy(c) - cy;
    const north = dy < -0.5 * R && dy > -3.2 * R && Math.abs(dx) < 3 * R;
    return Math.hypot(dx, dy) + (north ? 3 * R : 0);
  };
  return footprint
    .filter((c) => c !== city.cell && !siteCells.has(c) && !w.cityByCell.has(c))
    .sort((a, b) => cost(a) - cost(b) || a - b);
}

// Bounding box of the footprint (km).
function bboxOf(grid, footprint) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of footprint) {
    const x = grid.cx(c), y = grid.cy(c);
    x0 = Math.min(x0, x - grid.R); x1 = Math.max(x1, x + grid.R);
    y0 = Math.min(y0, y - grid.R); y1 = Math.max(y1, y + grid.R);
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}

/**
 * Everything the City View shows for one city. Per footprint hex: residents (lens "density"
 * `residents`, an estimate flagged by the lens) and the dominant land-use group with its
 * share of the hex's land.
 */
export function buildModel(app, city) {
  const { w } = app;
  const { nation, cities, resources, lenses } = app.data;
  const grid = w.grid;
  const provinceIdx = city.cell != null ? w.raw.owner[city.cell] : -1;
  const provinceRGB = w.provinceColor[provinceIdx] || [201, 164, 92];
  const own = Array.isArray(city.footprint) && city.footprint.length ? city.footprint : [city.cell];
  const footprint = own.filter((c) => c != null && c >= 0);
  const { sites, siteCells } = citySites(resources, city);
  // Per-hex tile yields.
  const density = lenses?.lenses?.find((l) => l.id === "density");
  const area = HEX_AREA(grid.R);
  const tiles = footprint.map((cell) => {
    const d = density?.residents?.[cell];
    return {
      cell, x: grid.cx(cell), y: grid.cy(cell),
      residents: Number.isFinite(d) ? d : null,
      land: landOf(w, cell),
      isCity: cell === city.cell,
    };
  });
  // Industries of the labour force. The map's districts come from districts.json, placed by
  // placeDistricts() once that file arrives; until then there are none.
  const inds = jobIndustries(city, nation);
  const free = freeHexes(w, city, footprint, siteCells);
  const peers = (city.peers || []).map((id) => app.cityById.get(id)).filter(Boolean);
  const provinces = city.provinces.map((pruid) => {
    const i = w.raw.provinces.findIndex((s) => s.pruid === pruid);
    return { pruid, index: i, abbr: w.raw.provinces[i].abbr, name: w.raw.provinces[i].name };
  });
  const residentsSum = tiles.reduce((a, t) => a + (t.residents || 0), 0);
  return {
    city, N: cities.length, nation, provinceIdx, hexArea: area, provinceRGB, provinces, footprint,
    mask: new Set(footprint), tiles, residentsSum, residentsEstimate: density?.estimate, sites,
    siteCells, inds, free, districts: [],
    placed: [], inCity: [], abbr: new Map(w.raw.provinces.map((p) => [p.pruid, p.abbr])),
    bbox: bboxOf(grid, footprint), peers,
  };
}

/**
 * Put the metro's districts on the map (schematic positions): the first ones on the free footprint
 * hexes nearest the city, the rest in a row inside the city's own hex. list = [{id, short, mapLq,
 * color, icon, …}] (districts.js cityDistricts). Sets m.districts, m.placed and m.inCity; the map
 * layer reads them on its next frame.
 */
export function placeDistricts(m, list) {
  const ds = (list || []).map((d) => ({ ...d, lq: d.mapLq ?? null }));
  m.districts = ds;
  m.placed = [];
  m.inCity = [];
  ds.forEach((d, k) => {
    if (k < m.free.length) {
      m.placed.push({ ...d, cell: m.free[k] });
    } else {
      m.inCity.push(d);
    }
  });
}

/** Population series [{year, value, status}] from pop_series (null years dropped); status is the
 * publisher's mark of the year (pop_status, e.g. "preliminary") or "". */
export function popSeries(city) {
  const s = city.pop_series;
  if (!s || typeof s !== "object") {
    return [];
  }
  return Object.entries(s)
    .filter(([, v]) => Number.isFinite(v))
    .map(([y, v]) => ({ year: +y, value: v, status: city.pop_status?.[y] || "" }))
    .sort((a, b) => a.year - b.year);
}

/** How many cities have a non-null rank for this key (the "of N"). */
export function rankCount(cities, key) {
  let n = 0;
  for (const c of cities) {
    if (c.ranks?.[key] != null) {
      n++;
    }
  }
  return n;
}

/** A resource value with its unit, short ("3.9 GW", "878 jobs"). */
export function resourceValue(item, type, compact) {
  const v = item.value;
  if (!Number.isFinite(v)) {
    return "";
  }
  const u = type?.unit || "";
  if (u === "MW") {
    return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} GW` : `${Math.round(v)} MW`;
  }
  return `${compact(v)} ${u}`.trim();
}

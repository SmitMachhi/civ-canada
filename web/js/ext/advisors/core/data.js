// The advisors' data model: three levels (provinces and territories, cities, census divisions)
// of rows with typed fields, plus the links between rows and the hex map. Built once from
// app.data after divisions.json has loaded (null divisions: that level is missing).
//
//   data = {app, nation, nat, vintage, levels: {provinces, cities, divisions}, source(id),
//           cellCity, items, typeById, extended: Set}
import { fin } from "./util.js";
import { citiesLevel, provincesLevel } from "./levels.js";
import { divisionsLevel } from "./divisionLevel.js";
import { addBreakdowns } from "./breakdowns.js";

function cellIndex(app) {
  const { cities = [] } = app.data;
  const owner = app.w.raw.owner, division = app.w.raw.division || [];
  const provinceCells = new Map(), divisionCells = new Map();
  const push = (m, k, i) => {
    if (!m.has(k)) {
      m.set(k, []);
    }
    m.get(k).push(i);
  };
  for (let i = 0; i < app.w.grid.size; i++) {
    if (!(owner[i] >= 0)) {
      continue;
    }
    push(provinceCells, owner[i], i);
    if (division[i] >= 0) {
      push(divisionCells, division[i], i);
    }
  }
  // cell → city: footprints, smaller cities first so a bigger one wins; then each city's own cell.
  const cellCity = new Map();
  for (let k = cities.length - 1; k >= 0; k--) {
    for (const cell of cities[k].footprint || []) {
      cellCity.set(cell, cities[k]);
    }
  }
  for (const c of cities) {
    if (c.cell != null) {
      cellCity.set(c.cell, c);
    }
  }
  return { provinceCells, divisionCells, cellCity };
}

/** MW of the mapped power sites per city (resources.json items with a unit and a cma). */
function powerByCity(res) {
  const unit = new Map((res?.types || []).map((t) => [t.id, t.unit]));
  const out = new Map();
  for (const it of res?.items || []) {
    if (unit.get(it.type) !== "MW" || !fin(it.value) || !it.cma) {
      continue;
    }
    out.set(it.cma, (out.get(it.cma) || 0) + it.value);
  }
  return out;
}

/** Land area per province index: the exact sum of its census divisions. */
function provinceLand(app, file) {
  const out = new Map();
  if (!file) {
    return out;
  }
  const pc = file.columns.indexOf("province"), lc = file.columns.indexOf("land_km2");
  const index = new Map(app.data.provinces.map((p, i) => [p.pruid, i]));
  for (const r of file.rows) {
    const i = index.get(r[pc]);
    if (fin(r[lc])) {
      out.set(i, (out.get(i) || 0) + r[lc]);
    }
  }
  return out;
}

export function buildData(app) {
  const { nation, resources, sources = [], divisions } = app.data;
  const idx = { ...cellIndex(app), mwByCity: powerByCity(resources),
    provLand: provinceLand(app, divisions) };
  const byId = new Map(sources.map((s) => [s.id, s]));
  const levels = { provinces: provincesLevel(app, idx), cities: citiesLevel(app, idx),
    divisions: divisionsLevel(app, idx, divisions) };
  const typeById = new Map((resources?.types || []).map((t) => [t.id, t]));
  addBreakdowns(app, levels, typeById);
  return {
    app, nation, nat: nation.nation || {}, vintage: nation.vintage || "2021 Census",
    levels, cellCity: idx.cellCity, items: resources?.items || [], typeById,
    source: (id) => byId.get(id) || null,
    extended: new Set(),
  };
}

/** The map highlight for some rows of one level (gold outline; other land dimmed when asked). */
export function rowsHighlight(level, rows, opts = {}) {
  if (!level || !rows || !rows.length) {
    return null;
  }
  const one = rows.length === 1 ? rows[0] : null;
  const name = (r) => (r.level === "provinces" ? r.name : `${r.full || r.name}, ${r.sub}`);
  const label = opts.label ?? (one ? name(one) : "");
  return { ...level.highlight(rows, opts), dimOthers: !!opts.dim, color: opts.color, label };
}

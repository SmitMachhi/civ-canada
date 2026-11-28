// The census divisions level: every divisions.json column (except cduid and cell) as a field.
import { F } from "./fields.js";
import { makeLevel } from "./levels.js";
import { frameBox } from "./frame.js";

// divisions.json column → its lenses.json lens (each holds the same per-division value)
export const DIVISION_LENS = {
  density: "density", income: "income", home_value: "home", low_income: "low_income",
  median_age: "age", immigrants: "immigrants", french: "french", indigenous: "indigenous",
  bachelors: "bachelors", broadband: "broadband", commute: "commute",
  homeownership: "homeownership", wellbeing: "wellbeing", provider: "provider", faith: "faith",
  faith_tradition: "faith_tradition", disasters: "disasters", forest: "forest", crop: "farmland",
  developed: "developed",
};

const GROUP = {
  population: "People", density: "People", median_age: "People", immigrants: "People",
  french: "People", indigenous: "People", income: "Prosperity", home_value: "Prosperity",
  low_income: "Prosperity", homeownership: "Prosperity", bachelors: "Knowledge",
  broadband: "Knowledge", commute: "Daily life", wellbeing: "Wellbeing",
  health_fair_poor: "Wellbeing", mental_fair_poor: "Wellbeing", mood_disorder: "Wellbeing",
  provider: "Wellbeing",
  faith: "Faith", faith_tradition: "Faith", disasters: "Hazards", forest: "Land", crop: "Land",
  developed: "Land",
  land_km2: "Land",
  name: "Name", province: "Name", cma: "Name",
};
const LABEL = { name: "Census division", province: "Province", cma: "City" };

function divisionFields(file) {
  return file.fields.filter((f) => f.key !== "cduid" && f.key !== "cell").map((f) =>
    F(f.key, LABEL[f.key] || f.label, f.format, { unit: f.unit, higher_is: f.higher_is,
      source: f.source, description: f.description, lens: DIVISION_LENS[f.key],
      group: GROUP[f.key] || "Other", estimate: f.estimate }));
}

function divisionRows(app, file) {
  const col = Object.fromEntries(file.columns.map((k, j) => [k, j]));
  const abbr = new Map(app.data.provinces.map((p) => [p.pruid, p.abbr]));
  const city = new Map(app.data.cities.map((c) => [c.id, c.name]));
  const trad = new Map((app.lensById?.get("faith_tradition")?.categories || [])
    .map((c) => [c.id, c.name]));
  return file.rows.map((r, i) => {
    const v = Object.fromEntries(file.columns.map((k, j) => [k, r[j]]));
    v.province = abbr.get(v.province) || v.province;
    v.cma = v.cma ? city.get(v.cma) || null : null;
    if (v.faith_tradition != null) {
      v.faith_tradition = trad.get(v.faith_tradition) || null;
    }
    return { key: r[col.cduid], name: v.name, sub: v.province, level: "divisions", ref: i, v };
  });
}

function frameDivision(app, cells) {
  const g = app.w.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cells) {
    x0 = Math.min(x0, g.cx(c));
    x1 = Math.max(x1, g.cx(c));
    y0 = Math.min(y0, g.cy(c));
    y1 = Math.max(y1, g.cy(c));
  }
  const R = g.R * 6;
  frameBox(app, { x0: x0 - R, y0: y0 - R, x1: x1 + R, y1: y1 + R }, { pad: 24, maxScale: 2.4 });
}

export function divisionsLevel(app, idx, file) {
  if (!file) {
    return null;
  }
  const rows = divisionRows(app, file);
  // A division smaller than a hex owns no cell: divisions.json `cell` stands in.
  const cellsOf = (r) => idx.divisionCells.get(r.ref) || [r.v.cell];
  return makeLevel({
    id: "divisions", label: "Census divisions", noun: "census division", rows,
    fields: divisionFields(file),
    highlight: (list) => ({ cells: new Set(list.flatMap(cellsOf)) }),
    rowAtCell: (cell) => rows[app.w.raw.division?.[cell]] || null,
    focus: (row) => frameDivision(app, cellsOf(row)),
    cellsOf,
  });
}

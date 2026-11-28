// The three levels of rows the advisors work over, linked to the hex map.
//   level = {id, label, noun, rows, fields, field(key), byKey, highlight(rows, o), rowAtCell(cell),
//            focus(row), cellsOf(row), addFields(list)}
//   row   = {key, name, sub, full?, level, ref, v: {fieldKey: value}}
import { F, LAND_KEYS, cityFields, econFields, provinceFields } from "./fields.js";
import { ratio } from "./util.js";
import { gdpPerPerson } from "../../../ui/infoPanel.js";

export function makeLevel(def) {
  const fieldByKey = new Map(def.fields.map((f) => [f.key, f]));
  return {
    ...def,
    byKey: new Map(def.rows.map((r) => [r.key, r])),
    field: (k) => fieldByKey.get(k) || null,
    addFields(list) {
      for (const f of list) {
        if (fieldByKey.has(f.key)) {
          continue;
        }
        def.fields.push(f);
        fieldByKey.set(f.key, f);
      }
      this.fields = def.fields;
    },
  };
}

export function econValues(o, nation) {
  const workers = (nation.yields || []).filter((y) => y.unit === "labour_force");
  return {
    population: o.population ?? null, growth: o.growth ?? null, gdp: o.gdp ?? null,
    gdp_pc: gdpPerPerson(o), median_income: o.median_income ?? null,
    median_rent: o.median_rent ?? null, home_value: o.home_value ?? null,
    affordability: ratio(o.home_value, o.median_income), rent_burden: o.rent_burden ?? null,
    unemployment: o.unemployment ?? null, employed: o.employed ?? null,
    ...Object.fromEntries(workers.map((y) => [`y_${y.key}`, o.yields?.[y.key] ?? null])),
  };
}

export function provincesLevel(app, idx) {
  const { provinces = [], nation } = app.data;
  const rows = provinces.map((p, i) => {
    const land = idx.provLand.get(i) ?? null;
    return { key: p.pruid, name: p.name, sub: p.abbr, level: "provinces", ref: i, v: {
      name: p.name, abbr: p.abbr, ...econValues(p, nation), land_km2: land,
      density: ratio(p.population, land), gdp_industry_total: p.gdp_industry_total ?? null,
      ...Object.fromEntries(LAND_KEYS.map((k) => [`land_${k}`, p.land?.[k] ?? null])),
      energy_mw: p.energy ? p.energy.total : null, faith: p.faith ?? null,
    } };
  });
  return makeLevel({
    id: "provinces", label: "Provinces and territories", noun: "province or territory", rows,
    fields: [F("name", "Province or territory", "text", { group: "Name" }),
      ...econFields(nation), ...provinceFields(nation)],
    highlight: (list) => ({ provinces: new Set(list.map((r) => r.ref)) }),
    rowAtCell: (cell) => (app.w.raw.owner[cell] >= 0 ? rows[app.w.raw.owner[cell]] : null),
    focus: (row) => app.selectProvince(row.ref, { fly: true }),
    cellsOf: (row) => idx.provinceCells.get(row.ref) || [],
  });
}

function cityKind(c) {
  if (c.id.length > 3) {
    return "Largest census subdivision";
  }
  if (c.metro) {
    return "CMA";
  }
  return "CA";
}

export function citiesLevel(app, idx) {
  const { cities = [], nation } = app.data;
  const abbr = (pr) => app.data.provinces.find((p) => p.pruid === pr)?.abbr || pr;
  const rows = cities.map((c) => {
    const sub = (c.provinces || []).map(abbr).join("–");
    const gdpEst = c.estimates?.gdp || null; // estimated GDP: GDP and GDP per person carry it
    return { key: c.id, name: c.name, full: c.full, sub, level: "cities", ref: c,
      est: gdpEst && { gdp: gdpEst, gdp_pc: gdpEst }, v: {
      name: c.name, provinces: sub, kind: cityKind(c), ...econValues(c, nation),
      power_mw: idx.mwByCity.get(c.id) ?? 0, total_income: c.total_income ?? null,
    } };
  });
  const byCity = new Map(rows.map((r) => [r.ref, r]));
  return makeLevel({
    id: "cities", label: "Cities", noun: "city", rows,
    fields: [F("name", "City", "text", { group: "Name" }), ...cityFields(),
      ...econFields(nation, nation.descriptions?.gdp_per_capita)],
    highlight: (list, o = {}) => {
      const cells = new Set();
      for (const r of list) {
        for (const c of r.ref.footprint || [r.ref.cell]) {
          cells.add(c);
        }
      }
      const ring = list.length <= (o.ringMax ?? 30);
      return { cells, cities: ring ? new Set(list.map((r) => r.key)) : undefined };
    },
    rowAtCell: (cell) => byCity.get(idx.cellCity.get(cell)) || null,
    focus: (row) => app.selectCity(row.ref, { fly: true }),
    cellsOf: (row) => row.ref.footprint || [row.ref.cell],
  });
}

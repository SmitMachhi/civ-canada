// Columns from the breakdowns the core files carry: the labour force by industry sector (2021
// Census, provinces and cities), GDP by industry (Table 36-10-0487, provinces) and power
// capacity by type (NACEI and wind files, provinces).
import { F } from "./fields.js";

function jobFields(nation) {
  return Object.entries(nation.industries || {}).map(([k, label]) => F(`jobs_${k}`,
    `Labour force: ${label}`, "int", { unit: "people 15+", source: "census_profile",
      group: "Labour force by industry", description: `Labour force aged 15+ in ${label}, where `
        + "they live (2021 Census, NAICS 2017; includes unemployed people whose last job was "
        + "in it)." }));
}

const capFields = (keys, typeById) => keys.map((k) => F(`mw_${k}`,
  `Capacity: ${typeById.get(k)?.name || k.replace(/_/g, " ")}`, "mw", { unit: "MW",
  source: "nacei_plants", group: "Energy", description: "MW of every plant of this type in the "
    + "NACEI files (2017) and, for wind, the Canadian Wind Turbine Database (2025)." }));

export function addBreakdowns(app, levels, typeById) {
  const { nation, provinces } = app.data;
  const jobs = jobFields(nation), keys = Object.keys(nation.industries || {});
  for (const lv of [levels.provinces, levels.cities]) {
    lv.addFields(jobs);
    for (const r of lv.rows) {
      const src = lv.id === "cities" ? r.ref : provinces[r.ref];
      for (const k of keys) {
        r.v[`jobs_${k}`] = src.jobs?.[k] ?? null;
      }
    }
  }
  const gdp = (nation.gdp_industries || []).map((i) => F(`gdp_${i.code}`, `GDP: ${i.name}`,
    "money", { unit: "$ per year", source: "gdp_industry", group: "GDP by industry",
      description: `${nation.gdp_industry_vintage}, Table 36-10-0487, row ${i.code}.` }));
  const mwKeys = Object.keys(provinces.find((p) => p.energy)?.energy?.by_type || {});
  levels.provinces.addFields([...gdp, ...capFields(mwKeys, typeById)]);
  for (const r of levels.provinces.rows) {
    const p = provinces[r.ref];
    for (const i of nation.gdp_industries || []) {
      r.v[`gdp_${i.code}`] = p.gdp_by_industry?.[i.code] ?? null;
    }
    for (const k of mwKeys) {
      r.v[`mw_${k}`] = p.energy ? p.energy.by_type?.[k] ?? null : null;
    }
  }
}

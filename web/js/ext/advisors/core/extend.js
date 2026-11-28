// Columns from files that load on demand. extendData(data, names) loads the named files
// (military, districts, citizens, disasters) through app.loadData and adds their columns to the
// levels once per data model. A missing file (null) adds nothing. Returns the files by name.
import { F } from "./fields.js";
import { extendCitizens } from "./extendCitizens.js";

// Residents by military service status, for provinces and cities alike.
const people = (v, g) => [
  F("serving", "Serving members", "int", { ...g, unit: "people 17+", source: "census_military",
    description: "Residents 17+ serving in the Canadian Armed Forces, where they live "
      + `(${v.serving}).` }),
  F("serving_share", "Serving share", "pct", { ...g, unit: "of residents 17+",
    source: "census_military", description: `Serving members ÷ residents 17+ (${v.serving}).` }),
  F("veterans", "Veterans", "int", { ...g, unit: "people 17+", source: "census_veterans",
    description: "Residents 17+ who served in the Regular Force or the Primary Reserve and no "
      + `longer serve, where they live (${v.veterans}, 25% sample).` }),
  F("veterans_share", "Veterans share", "pct", { ...g, unit: "of residents 17+",
    source: "census_veterans", description: `Veterans ÷ residents 17+ (${v.veterans}).` }),
];
const PEOPLE = ["serving", "serving_share", "veterans", "veterans_share"];
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row?.[k] ?? null]));

function extendMilitary(data, mil) {
  const { provinces, cities } = data.levels;
  const v = mil.vintage || {};
  const g = { group: "Military" };
  provinces.addFields([...people(v, g),
    F("civilians", "Defence civilians", "int", { ...g, unit: "public servants",
      source: "defence_civilians", description: `National Defence public servants by `
        + `province of work (${v.civilians}).` }),
    F("defence_va", "Defence value added", "money", { ...g, unit: "$ per year",
      source: "defence_gdp", description: `GDP of the industry Defence services (NAICS 9111), `
        + `mostly pay: not defence spending (${v.value_added}).` }),
    F("properties", "Defence properties", "int", { ...g, unit: "properties", source: "dfrp",
      description: `National Defence properties of primary use Military (${v.properties}).` }),
  ]);
  for (const r of provinces.rows) {
    const p = mil.provinces?.[r.key];
    Object.assign(r.v, pick(p, [...PEOPLE, "civilians", "properties"]),
      { defence_va: p?.value_added_cad ?? null });
  }
  cities.addFields(people(v, g));
  for (const r of cities.rows) {
    Object.assign(r.v, pick(mil.cities?.[r.key], PEOPLE));
  }
}

function extendDistricts(data, d) {
  const { cities, divisions } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c.name]));
  const g = { group: "Districts", source: "industry_metros" };
  cities.addFields([
    F("city_type", "City type", "text", { ...g, description: "The banner's badge. "
      + (d.rule?.text || "") }),
    F("districts", "Districts", "text", { ...g, description: "Districts the city qualifies for, "
      + "strongest first (2021 Census employed residents by industry)." }),
    F("top_industry", "Most specialised industry", "text", { ...g, description: "The industry "
      + "group with the highest location quotient among those the file lists." }),
    F("top_lq", "Its location quotient", "lq", { ...g, unit: "× Canada's share",
      description: "Its share of the city's employed residents ÷ its share in Canada." }),
  ]);
  for (const r of cities.rows) {
    const c = d.cities?.[r.key], top = c?.top?.[0];
    Object.assign(r.v, { city_type: c?.badge?.label ?? null,
      districts: c ? (c.districts || []).map((x) => cat.get(x.id) || x.id).join(", ") || null
        : null,
      top_industry: top ? d.industries?.[top.naics]?.title || top.naics : null,
      top_lq: top?.lq ?? null });
  }
  if (!divisions || !d.divisions) {
    return;
  }
  divisions.addFields([F("districts", "Districts", "text", { ...g, source: "industry_divisions",
    description: "Districts the census division qualifies for, strongest first." })]);
  for (const r of divisions.rows) {
    const x = d.divisions[r.key];
    r.v.districts = x ? (x.districts || []).map((y) => cat.get(y[0]) || y[0]).join(", ") || null
      : null;
  }
}

function extendDisasters(data, dis) {
  const { provinces } = data.levels;
  const g = { group: "Hazards", source: "cdd", unit: "events" };
  const end = dis.last_event || "2022";
  provinces.addFields([
    F("cdd_events", "Disaster database events", "int", { ...g, description: "Events of the "
      + `Canadian Disaster Database touching the province or territory, to ${end}.` }),
    F("cdd_natural", "Natural disasters", "int", { ...g,
      description: "Events of the group Natural." }),
    F("cdd_since_2000", "Events since 2000", "int", { ...g, description: "Events since 2000." }),
    F("cdd_dead", "Deaths, events naming it alone", "int", { ...g, unit: "people",
      description: dis.notes?.provinces || "" }),
  ]);
  for (const r of provinces.rows) {
    const p = dis.provinces?.[r.key];
    Object.assign(r.v, { cdd_events: p?.events ?? null, cdd_natural: p?.by_group?.Natural ?? null,
      cdd_since_2000: p?.since_2000 ?? null, cdd_dead: p?.dead ?? null });
  }
}

const EXTEND = { military: extendMilitary, districts: extendDistricts,
  citizens: extendCitizens, disasters: extendDisasters };

export async function extendData(data, names) {
  const app = data.app;
  const files = Object.fromEntries(await Promise.all(names.map(async (n) =>
    [n, await app.loadData(n).catch(() => null)])));
  for (const n of names) {
    if (data.extended.has(n) || !files[n]) {
      continue;
    }
    data.extended.add(n);
    EXTEND[n](data, files[n]);
  }
  return files;
}

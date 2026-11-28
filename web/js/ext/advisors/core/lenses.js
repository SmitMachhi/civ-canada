// Map colourings the advisors add beside the built-in lenses. Each is an ordinary lens object
// ({id, name, ramp, domain, scale, format, values: per cell}) that app.setLens() accepts, built
// once per data model and cached. They hold only values already in web/data.
import { fin, labourForce, quantile } from "./util.js";

// Diverging: shrinking (brick) ← no change (parchment) → growing (teal).
const GROWTH_RAMP = ["#7a1f2b", "#c2463d", "#e8a07a", "#efe6d2", "#8fcbb8", "#2e9c8a", "#0f5e57"];
export const SCIENCE_RAMP = ["#0a1a33", "#173a6b", "#2f63a8", "#4f93d6", "#8cc2ee", "#e4f3ff"];

const cache = new WeakMap();

function memo(data, key, make) {
  let m = cache.get(data);
  if (!m) {
    cache.set(data, (m = new Map()));
  }
  if (!m.has(key)) {
    m.set(key, make());
  }
  return m.get(key);
}

function symDomain(vals, q = 0.03) {
  const s = vals.filter(fin).map(Math.abs).sort((a, b) => a - b);
  const d = s.length ? quantile(s, 1 - q) : 0.05;
  const r = Math.max(0.005, Math.round(d * 200) / 200);
  return [-r, r];
}

export function robust(vals, q = 0.02) {
  const s = vals.filter(fin).sort((a, b) => a - b);
  return s.length ? [quantile(s, q), quantile(s, 1 - q)] : [0, 1];
}

const lens = (o) => ({ group: "people", icon: "layers", emoji: "", scale: "linear",
  higher_is: "neutral", ...o });

/** A per-city value as a lens: each hex of a city's footprint (other hexes grey). */
function cityValues(data, valueOf) {
  const values = new Array(data.app.w.grid.size).fill(null);
  for (const [cell, city] of data.cellCity) {
    const v = valueOf(city);
    if (fin(v)) {
      values[cell] = v;
    }
  }
  return values;
}

/** Each hex's province growth (null where no province owns the hex). */
function provinceGrowthValues(data, rows) {
  return Array.from(data.app.w.raw.owner, (o) => {
    if (o >= 0) {
      return rows[o]?.v.growth ?? null;
    }
    return null;
  });
}

/** Population growth 2016 to 2021 per hex: by city (other hexes grey) or by province. */
export function growthLens(data, by = "cities") {
  return memo(data, `growth-${by}`, () => {
    const yrs = (data.nat.growth_years || []).join("–");
    const rows = data.levels[by].rows;
    const values = by === "provinces" ? provinceGrowthValues(data, rows)
      : cityValues(data, (c) => c.growth);
    return lens({ id: `csl-growth-${by}`, name: by === "provinces" ? "Growth by province"
      : "Growth by city", icon: "l-people", unit: "population change", format: "pct",
    domain: symDomain(rows.map((r) => r.v.growth)), ramp: GROWTH_RAMP, source: "census_profile",
    description: `Population change ${yrs}, 2021 Census counts on 2021 boundaries, by `
      + (by === "provinces" ? "province or territory." : "city. Grey hexes lie outside them."),
    values });
  });
}

/** The science yield's labour force as a share of the labour force, by city (other hexes grey). */
export function scienceLens(data) {
  return memo(data, "science", () => {
    const share = (c) => (fin(c.yields?.science) && labourForce(c) > 0
      ? c.yields.science / labourForce(c) : null);
    const sci = data.nation.yields?.find((y) => y.key === "science");
    return lens({ id: "csl-science-share", group: "knowledge", name: "Science labour force",
      icon: "l-degrees", unit: "of the labour force", format: "pct",
      domain: robust(data.levels.cities.rows.map((r) => share(r.ref))), ramp: SCIENCE_RAMP,
      source: "census_profile", description: `${sci?.label || "Science"} labour force as a share `
        + "of the labour force with an industry, by city (where they live). Grey hexes lie "
        + "outside the cities.",
      values: cityValues(data, share) });
  });
}

/** A per-province value as a lens. valueOf(pruid) → number | null. */
export function provinceLens(data, id, valueOf, opts = {}) {
  return memo(data, `province-${id}`, () => {
    const rows = data.levels.provinces.rows;
    const byIdx = rows.map((r) => valueOf(r.key));
    const values = Array.from(data.app.w.raw.owner, (o) => (o >= 0 && fin(byIdx[o]) ? byIdx[o]
      : null));
    return lens({ id: `csl-province-${id}`, name: id, format: "float", unit: "",
      domain: robust(byIdx, 0), ramp: SCIENCE_RAMP, ...opts, values });
  });
}

/** A divisions.json column as a lens (each hex takes its division's value). */
export function divisionLens(data, key, opts = {}) {
  return memo(data, `division-${key}`, () => {
    const lv = data.levels.divisions, f = lv.field(key);
    const div = data.app.w.raw.division || [];
    const values = Array.from(div, (d) => (d >= 0 && fin(lv.rows[d]?.v[key])
      ? lv.rows[d].v[key] : null));
    return lens({ id: `csl-division-${key}`, name: f?.label || key, format: f?.format || "float",
      unit: f?.unit || "", source: f?.source || "", description: f?.description || "",
      estimate: f?.estimate || null, // the tooltip's and legend's estimate mark
      domain: robust(lv.rows.map((r) => r.v[key])), ramp: SCIENCE_RAMP, ...opts, values });
  });
}

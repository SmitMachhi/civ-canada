// Banner measuring: the widths of a city's plate parts, measured once per city and layout.
import { compact, popShort } from "../../ext/cityView/fmt.js"; // format.js + a 1000K → 1.0M fix
import { isCapital } from "../../world.js";
import { specialty } from "./specialty.js";

/** city.growth as a fraction (a number, a percent > 1.5, or {rate|pct|value}); null if absent. */
function growthOf(city) {
  let g = city.growth;
  if (g && typeof g === "object") {
    g = g.rate ?? (g.pct != null ? g.pct / 100 : g.value);
  }
  if (!Number.isFinite(g)) {
    return null;
  }
  return Math.abs(g) > 1.5 ? g / 100 : g;
}

/** Whether a space or punctuation joins a full-size run: the run before it, else yes. */
function followsBig(last) {
  if (last) {
    return last.big;
  }
  return true;
}

/** "+1.2%" or "−1.2%" for a growth fraction; empty when there is none. */
function growthText(growth) {
  if (growth == null) {
    return "";
  }
  return `${growth >= 0 ? "+" : "−"}${Math.abs(growth * 100).toFixed(1)}%`;
}

/**
 * Split a name into small-caps runs: capitals, digits and punctuation full size, lower case as
 * small capitals.
 */
function smallCapRuns(name) {
  const runs = [];
  for (const ch of name) {
    const last = runs[runs.length - 1];
    const letter = ch.toLowerCase() !== ch.toUpperCase();
    // spaces and punctuation stay with the run they follow, so a run boundary never falls on a
    // space
    const big = letter ? ch === ch.toUpperCase() : followsBig(last);
    if (last && last.big === big) {
      last.t += big ? ch : ch.toUpperCase();
    } else {
      runs.push({ t: big ? ch : ch.toUpperCase(), big });
    }
  }
  return runs;
}

// `${city.id}|${layout}` -> measured layout (fonts are fixed, so measure once)
const metrics = new Map();

export function measure(ctx, city, yields, nation, L) {
  const key = `${city.id}|${L.name}`;
  let m = metrics.get(key);
  const ref = city.name + city.population;
  if (m && m.nation === nation && m.yields === yields && m.cityRef === ref) {
    return m;
  }
  ctx.save();
  const runs = smallCapRuns(city.name);
  let nameW = 0;
  for (const r of runs) {
    ctx.font = r.big ? L.big : L.small;
    r.w = ctx.measureText(r.t).width;
    nameW += r.w;
  }
  const capital = isCapital(city);
  if (capital) {
    nameW += L.star + 3;
  }
  ctx.font = L.pop;
  const pop = popShort(city.population);
  const popW = ctx.measureText(pop).width;
  const growth = growthOf(city);
  const chevW = growth == null ? 0 : L.chev + 3;
  const capW = Math.ceil(Math.max(L.capMin, popW + chevW + 14));
  ctx.font = L.yieldFont;
  // An estimated GDP (cities.json `estimates.gdp`) carries the estimate glyph after its value.
  const estW = L.yieldIcon * 0.8;
  const parts = (yields || []).map((yd) => {
    const t = compact(city.yields?.[yd.key]);
    const est = yd.key === "gold" && !!city.estimates?.gdp && city.yields?.gold != null;
    return { yd, t, est, w: ctx.measureText(t).width + (est ? estW + 1 : 0) };
  });
  const yieldsW = parts.reduce((a, p) => a + L.yieldIcon + 2 + p.w + L.yieldGap, 0) - L.yieldGap;
  const growthTxt = growthText(growth);
  const growthW = growthTxt ? ctx.measureText(growthTxt).width : 0;
  ctx.restore();
  const spec = specialty(city, nation);
  const specW = spec ? L.spec + 3 : 0;
  const plateW = capW + 8 + nameW + 8 + specW;
  const tierW = parts.length ? Math.ceil(yieldsW + 18) : 0;
  m = {
    runs, nameW, capital, pop, popW, chevW, capW, parts, yieldsW, tierW, spec, specW, plateW,
    growth, growthTxt, growthW, nation, yields, cityRef: city.name + city.population,
  };
  metrics.set(key, m);
  return m;
}

// Shared building blocks for the city and province panels (both render into #city-panel,
// see panelSheet.js).
import { compact, dollars, esc, int, money, pct, yieldValue } from "../format.js";
import { estMark } from "./estimate.js";
import { whyMark } from "./whyMark.js";
import { icon, glyph } from "./icon.js";

// Rent burden's name and caveat, one text for the panels, the City View and the advisors
// (ext/advisors/core/fields.js): cities.json `rent_burden` is a ratio of two medians.
// The rent burden's label; its description is data (nation.json descriptions.rent_burden: the
// two Census Profile characteristics, a year apart).
export const RENT_BURDEN = { label: "Renters' cost ÷ all households' income" };

// Industry → a "district" glyph: SVG icons i-<key> from icons.js; these emoji are only the
// fallback.
export const DISTRICT_ICON = {
  agriculture: "🌾", mining: "⛏️", construction: "🏗️", manufacturing: "🏭", wholesale: "📦",
  retail: "🛍️", transportation: "🚢", utilities: "⚡", information: "📡", finance: "🏦",
  real_estate: "🏘️", professional: "🔬", management: "🏢", admin: "🗂️", education: "🎓",
  health: "🏥", arts: "🎭", accommodation: "🍽️", other: "🔧", public_admin: "🏛️",
};

// Yield tiles; `ranks` (optional) adds "#3 of 49" under each.
export function yieldGrid(nation, yields, ranks = null, rankOf = 0, est = null) {
  return nation.yields
    .map((y) => {
      const v = yields?.[y.key];
      const r = ranks?.[y.key];
      const label = y.key === "gold" ? "GDP" : y.label;
      const gdp = y.key === "gold" ? " (GDP)" : "";
      const rankTip = `Rank among the ${rankOf} provinces and territories (1 = largest)`;
      const rank = r ? `<div class="rank" title="${rankTip}">#${r} of ${rankOf}</div>` : "";
      const mark = y.key === "gold" && est ? estMark(est, 11) : "";
      return `<div class="yield-tile" title="${esc(y.label)}${gdp}: ${esc(y.description || "")}">
        <div class="ico" style="color:${esc(y.color)}">${glyph(y, 20)}</div>
        <div class="val" style="color:${esc(y.color)}">${yieldValue(y, v)}${mark}</div>
        <div class="lbl">${esc(label)}</div>
        ${rank}</div>`;
    })
    .join("");
}

// CSS class of a comparison: none when neutral, else good or bad.
function cmpClass(neutral, better) {
  if (neutral) {
    return "";
  }
  return better ? "good" : "bad";
}

// Arrow of a comparison: "≈" when level, else up or down against Canada.
function cmpArrow(level, ratio) {
  if (level) {
    return "≈";
  }
  return ratio > 1 ? "▲" : "▼";
}

// A "×N" badge on an industry whose labour share is far above (hi) or below (lo) Canada's.
function lqBadge(lq, tip) {
  if (lq >= 1.3 || lq <= 0.6) {
    const side = lq >= 1.3 ? "hi" : "lo";
    return `<span class="lq ${side}" title="${tip}">×${lq.toFixed(1)}</span>`;
  }
  return "";
}

// One "value ▲ Canada value" row. higherIsGood: true / false / null (neutral).
export function statRow(ic, fallback, label, v, nv, fmt, higherIsGood, title = "") {
  let cmp = "";
  if (v != null && nv != null && nv !== 0) {
    const ratio = v / nv;
    // Within 3% of the Canada value reads as level: no arrow, no colour.
    const level = Math.abs(ratio - 1) < 0.03;
    const better = higherIsGood ? ratio >= 1 : ratio <= 1;
    const cls = cmpClass(level || higherIsGood == null, better);
    const arrow = cmpArrow(level, ratio);
    cmp = `<span class="cmp ${cls}">${arrow} Canada ${fmt(nv)}</span>`;
  }
  const head = `<span class="sl">${icon(ic, fallback, { size: 14 })}${esc(label)}`
    + `${whyMark(title)}</span>`;
  const tip = title ? ` title="${esc(title)}"` : "";
  return `<div class="stat-row"${tip}>${head}<span><b>${fmt(v)}</b>${cmp}</span></div>`;
}

/** o: the area, n: Canada's figures, rentText: nation.json descriptions.rent_burden. */
export function amenities(o, n, rentText = "") {
  return `
    ${statRow("unemployment", "😐", "Unemployment", o.unemployment, n.unemployment,
      (x) => pct(x), false)}
    ${statRow("l-income", "💵", "Median household income", o.median_income, n.median_income,
      dollars, true)}
    ${statRow("l-home", "🏠", "Median dwelling value", o.home_value, n.home_value, dollars, null)}
    ${statRow("l-homeownership", "🔑", "Median renter cost / mo", o.median_rent, n.median_rent,
      dollars, false)}
    ${statRow("l-rent-burden", "•", RENT_BURDEN.label, o.rent_burden, n.rent_burden,
      (x) => pct(x), false, rentText)}`;
}

/** The labour force aged 15+ with an industry: the sum of `jobs` (null when there is none). */
export function labourForce(o) {
  const v = Object.values(o?.jobs || {}).filter(Number.isFinite);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}

// Labour force by industry with location quotients vs. the nation ("specialisation"). limit = max
// rows (0 = all).
export function industries(o, nation, limit = 0) {
  const n = nation.nation;
  const total = labourForce(o) || 1;
  const nTotal = labourForce(n) || 1;
  let rows = Object.entries(o.jobs || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  if (limit) {
    rows = rows.slice(0, limit);
  }
  if (!rows.length) {
    return `<p class="muted">No industry data.</p>`;
  }
  const maxShare = rows[0][1] / total;
  return rows
    .map(([k, v]) => {
      const share = v / total;
      const nShare = (n.jobs?.[k] || 0) / nTotal;
      const lq = nShare > 0 ? share / nShare : 1;
      const tip = `Share of the labour force is ${lq.toFixed(1)}× the Canadian share`;
      const badge = lqBadge(lq, tip);
      const ic = icon(`i-${k}`, DISTRICT_ICON[k] || "•");
      const name = esc(nation.industries?.[k] || k);
      const fill = lq >= 1.3 ? "#9fd76a" : "#c9a45c";
      const bar = `width:${(share / maxShare) * 100}%;background:${fill}`;
      return `<div class="ind"><span aria-hidden="true">${ic}</span>
        <span>${name}${badge}</span><span class="n">${compact(v)} · ${pct(share, 0)}</span>
        <div class="bar"><i style="${bar}"></i></div></div>`;
    })
    .join("");
}

/**
 * GDP per person: a city's and Canada's `gdp_per_capita` (GDP ÷ the same year's population
 * estimate, nation.json descriptions.gdp_per_capita; null without that year's estimate); a
 * province has no such field, so GDP ÷ its census count.
 */
export function gdpPerPerson(o) {
  if (o && "gdp_per_capita" in o) {
    return o.gdp_per_capita ?? null;
  }
  return o?.gdp != null && o.population ? o.gdp / o.population : null;
}

export function gdpRow(o) {
  if (o.gdp == null) {
    return "";
  }
  const year = o.gdp_year ? ` (${o.gdp_year})` : "";
  const mark = estMark(o.estimates?.gdp);
  const pp = gdpPerPerson(o);
  const per = pp != null ? `<span class="cmp">${money(pp)} per person</span>${mark}` : "";
  const why = pp == null && o.missing?.gdp_per_capita ? o.missing.gdp_per_capita : "";
  return `<div class="stat-row"><span class="sl">${icon("y-gold", "💰", { size: 14 })}GDP${year}` +
    `</span><span><b>${money(o.gdp)}</b>${mark}${per}</span></div>`
    + (why ? `<p class="muted">${esc(why)}</p>` : "");
}

/** A city's total income (cities.json total_income): recipients × their average total income. */
export function totalIncomeRow(o) {
  if (o.total_income == null) {
    return "";
  }
  const tip = `People aged 15+ in private households with income in ${o.total_income_year} × `
    + "their average total income (Census Profile, 25% sample)";
  return `<div class="stat-row" title="${esc(tip)}"><span class="sl">${icon("l-income", "💵",
    { size: 14 })}Total income (${o.total_income_year})</span><span><b>${money(o.total_income)}`
    + "</b></span></div>";
}

// " · ▲ 3.4% since 2021" from growth / growth_years (cities and provinces), compared with Canada in
// the tooltip. Empty when growth is missing (null means "not measured", never zero).
export function growthSpan(o, n = null) {
  if (!Number.isFinite(o?.growth)) {
    return "";
  }
  const yrs = Array.isArray(o.growth_years) && o.growth_years.length === 2 ? o.growth_years : null;
  const p = (g) => `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(1)}%`;
  const period = yrs ? `${yrs[0]}–${yrs[1]}` : "the last few years";
  const ca = Number.isFinite(n?.growth) ? ` (Canada ${p(n.growth)})` : "";
  const tip = `Population change ${period}, census counts: ${p(o.growth)}${ca}`;
  const cls = o.growth >= 0 ? "good" : "bad";
  const arrow = o.growth >= 0 ? "▲" : "▼";
  const size = Math.abs(o.growth * 100).toFixed(1);
  const since = yrs ? ` <span class="since">since ${yrs[0]}</span>` : "";
  return ` · <span class="growth ${cls}" title="${esc(tip)}">${arrow} ${size}%${since}</span>`;
}

export function popLine(o, extra = "") {
  const people = `<b>${int(o.population)}</b> people · ${int(o.employed)} employed`;
  return `<div class="cp-pop">${icon("pop", "👥", { size: 16 })} ${people}${extra}</div>`;
}

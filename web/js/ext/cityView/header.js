// The City View's header: name, kind of area, provinces, population and GDP, ranks and the tabs.
import { esc, int } from "../../format.js";
import { money, popShort } from "./fmt.js";
import { estMark } from "../../ui/estimate.js";
import { icon } from "../../ui/icon.js";
import { css } from "../../color.js";
import { isCapital } from "../../world.js";
import { rankCount } from "./values.js";

export const TABS = [
  ["citizens", "Citizens", "pop"],
  ["districts", "Districts", "l-developed"],
  ["economy", "Economy", "y-gold"],
  ["workforce", "Workforce", "y-production"],
  ["resources", "Resources", "resources"],
  ["compare", "Compare", "layers"],
];

export function signed(g, d = 1) {
  if (g == null) {
    return "–";
  }
  return `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(d)}%`;
}

const rankCache = new WeakMap();
export function countOf(cities, key) {
  let m = rankCache.get(cities);
  if (!m) {
    rankCache.set(cities, (m = new Map()));
  }
  if (!m.has(key)) {
    m.set(key, rankCount(cities, key));
  }
  return m.get(key);
}

/** "Census metropolitan area", "Census agglomeration" or, for a fill city, "Census subdivision". */
export function areaKind(c) {
  if (c.metro) {
    return "Census metropolitan area";
  }
  return c.csds.length === 1 && c.csds[0] === c.id ? "Census subdivision" : "Census agglomeration";
}

function rankBadge(rank, of, label, tip, mark = "") {
  if (rank == null) {
    return "";
  }
  let tier = "bronze";
  if (rank <= 10) {
    tier = "gold";
  } else if (rank <= 50) {
    tier = "silver";
  }
  const t = tip || `${label}: #${rank} of ${of} cities (1 = highest)`;
  return `<div class="cv-rank ${tier}" title="${esc(t)}"><span class="cv-medal">#${rank}</span>`
    + `<span class="cv-rank-l">${esc(label)}${mark}</span></div>`;
}

/** A GDP-based rank badge: the medal, or for an estimated GDP a hollow one and the reason
 * (nation.json gdp_ranks.unranked): an estimate is shown, never ranked. */
function gdpBadge(m, key, label) {
  const c = m.city, est = estMark(c.estimates?.gdp, 10);
  if (!c.estimates?.gdp) {
    return rankBadge(c.ranks[key], countOf(m.cityList, key), label, "", est);
  }
  const why = m.nation.gdp_ranks?.unranked || "";
  return `<div class="cv-rank none" title="${esc(`${label}: ${why}`)}">`
    + `<span class="cv-medal">–</span><span class="cv-rank-l">${esc(label)}${est}</span>`
    + `<span class="cv-rank-why">${esc(why)}</span></div>`;
}

function growthHtml(c, n) {
  const g = Number.isFinite(c.growth) ? c.growth : null;
  if (g == null) {
    return "";
  }
  const [y0, y1] = c.growth_years;
  return `<span class="cv-growth ${g >= 0 ? "good" : "bad"}" title="Population change ${y0}–${y1}`
    + `, census counts on 2021 boundaries. Canada: ${signed(n.growth)}">${g >= 0 ? "▲" : "▼"} `
    + `${Math.abs(g * 100).toFixed(1)}% <small>since ${y0}</small></span>`;
}

function gdpHtml(c) {
  const lbl = `<span class="lbl">${icon("y-gold", "•", { size: 13 })} GDP`;
  if (c.gdp == null) {
    return `<div class="cv-big">${lbl}</span><b>–</b><span class="cv-sub">Not published for a `
      + `${esc(areaKind(c).toLowerCase())}</span></div>`;
  }
  const mark = estMark(c.estimates?.gdp);
  const pp = c.gdp_per_capita;
  const why = pp == null && c.missing?.gdp_per_capita ? esc(c.missing.gdp_per_capita) : "";
  return `<div class="cv-big">${lbl} ${c.gdp_year}</span><b>${money(c.gdp)}${mark}</b>`
    + `<span class="cv-sub">${pp == null ? "–" : money(pp)} per person${pp == null ? ""
      : mark}</span>${why ? `<span class="muted cv-sub">${why}</span>` : ""}</div>`;
}

export function header(m) {
  const c = m.city, n = m.nation.nation;
  const r = c.ranks;
  const N = (k) => countOf(m.cityList, k);
  const chips = m.provinces.map((s) => `<button class="chip" data-province="${s.index}" `
    + `title="Open ${esc(s.name)}">${esc(s.abbr)}</button>`).join("");
  const cap = isCapital(c) ? `<span class="cv-cap" title="National capital">`
    + `${icon("capital", "•", { size: 18 })}</span> ` : "";
  const tabs = TABS.map(([id, label, ic]) => `<button type="button" data-tab="${id}">`
    + `${icon(ic, "•", { size: 14 })}<span>${label}</span></button>`).join("");
  return `
  <div class="sheet-grip cv-grip" aria-hidden="true"></div>
  <header class="cv-head" style="--sc:${css(m.provinceRGB)}">
    <div class="cv-ribbon" aria-hidden="true"></div>
    <button class="icon-btn cv-close" data-close aria-label="Close the City View (Esc)"
      title="Back to the map (Esc)">${icon("close", "•", { size: 13 })}</button>
    <div class="cv-kind">City View · ${esc(areaKind(c))}</div>
    <div class="cv-title">
      <div class="cv-crest" aria-hidden="true"><span>${esc(popShort(c.population))}</span></div>
      <div class="cv-tt">
        <h2 class="cv-name" tabindex="-1">${cap}${esc(c.name)}</h2>
        <div class="cv-full">${esc(c.full)}</div>
        <div class="cv-typeslot" data-ctype></div>
        <div class="chips">${chips}</div>
      </div>
    </div>
    <div class="cv-headline">
      <div class="cv-big"><span class="lbl">${icon("pop", "•", { size: 13 })} Population</span>
        <b>${int(c.population)}</b>${growthHtml(c, n)}</div>
      ${gdpHtml(c)}
    </div>
    <div class="cv-ranks" aria-label="Ranks among the cities with each figure">
      ${rankBadge(r.population, N("population"), "Population")}
      ${gdpBadge(m, "gdp", "GDP")}
      ${gdpBadge(m, "gdp_per_capita", "GDP / person")}
      ${rankBadge(r.growth, N("growth"), "Growth",
        r.growth != null ? `Growth: #${r.growth} of ${N("growth")} (1 = fastest growing)` : "")}
    </div>
  </header>
  <nav class="cv-tabs" aria-label="City View sections">${tabs}</nav>`;
}

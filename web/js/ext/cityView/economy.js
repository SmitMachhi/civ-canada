// The City View's Economy (GDP, yields, the GDP-by-industry panel) and Workforce sections.
import { esc, int, pct } from "../../format.js";
import { compact, money, yieldValue } from "./fmt.js";
import { estMark } from "../../ui/estimate.js";
import { gdpPerPerson } from "../../ui/infoPanel.js";
import { icon, glyph } from "../../ui/icon.js";
import { areaKind, countOf } from "./header.js";

/** The tone class of a location quotient: well above Canada's share, well below, or near it. */
export function lqClass(lq) {
  if (lq >= 1.25) {
    return "hi";
  }
  if (lq <= 0.75) {
    return "lo";
  }
  return "mid";
}

export function lqBadge(lq) {
  if (lq == null) {
    return "";
  }
  const tip = `Location quotient: this share is ${lq.toFixed(2)}× Canada's share`;
  const cls = lqClass(lq);
  return `<span class="cv-lq ${cls}" title="${esc(tip)}">×${lq.toFixed(1)}</span>`;
}

/** "#3 of 41", or for an estimated GDP the reason it has no rank (nation.json gdp_ranks). */
function gdpRank(c, key, cities, nat) {
  if (c.ranks[key] != null) {
    return `#${c.ranks[key]} of ${countOf(cities, key)}`;
  }
  return c.estimates?.gdp ? esc(nat.gdp_ranks?.unranked || "") : "";
}

function gdpBlock(c, nat, cities) {
  const n = nat.nation;
  if (c.gdp == null) {
    return `<p class="cv-lead">Statistics Canada publishes GDP for the 41 census metropolitan areas
      only; ${esc(c.name)} is a ${esc(areaKind(c).toLowerCase())}, so it has no GDP figure.</p>`;
  }
  const perCap = c.gdp_per_capita, natPerCap = gdpPerPerson(n);
  const mark = estMark(c.estimates?.gdp);
  const pcTip = esc(nat.descriptions?.gdp_per_capita || "");
  const pcWhy = perCap == null && c.missing?.gdp_per_capita ? esc(c.missing.gdp_per_capita) : "";
  let pcTone = "";
  if (perCap != null) {
    pcTone = perCap >= natPerCap ? "good" : "bad";
  }
  return `<div class="cv-gdp">
    <div><span class="lbl">GDP (${c.gdp_year})</span><b>${money(c.gdp)}${mark}</b>
      <small>${gdpRank(c, "gdp", cities, nat)}</small></div>
    <div title="${pcTip}"><span class="lbl">GDP per person</span>
      <b>${perCap == null ? "–" : money(perCap)}${perCap == null ? "" : mark}</b>
      <small class="${pcTone}">Canada
        ${money(natPerCap)}</small>
      ${pcWhy ? `<small class="muted">${pcWhy}</small>` : ""}
    </div>
    <div><span class="lbl">Share of Canada's GDP</span><b>${pct(c.gdp / n.gdp, 2)}${mark}</b>
      <small>${pct(c.population / n.population, 2)} of people</small></div></div>`;
}

export function economySection(m) {
  const c = m.city, nat = m.nation;
  const yields = nat.yields.map((y) => {
    const rk = c.ranks[y.key];
    const gold = y.key === "gold", mark = gold ? estMark(c.estimates?.gdp) : "";
    const none = gold && rk == null && c.estimates?.gdp
      ? `<div class="rk"><small>${esc(nat.gdp_ranks?.unranked || "")}</small></div>` : "";
    return `<div class="cv-yield" style="--yc:${esc(y.color)}" title="${esc(y.label)}: `
      + `${esc(y.description)}"><div class="ico">${glyph(y, 20)}</div>`
      + `<div class="val">${yieldValue(y, c.yields[y.key])}${mark}</div>`
      + `<div class="lbl">${esc(gold ? "GDP" : y.label)}</div>`
      + `${rk != null ? `<div class="rk">#${rk} <small>of ${countOf(m.cityList, y.key)}</small>`
        + "</div>" : none}</div>`;
  }).join("");
  return `
  <section class="cv-sec" id="cv-economy" data-sec="economy" aria-labelledby="cv-h-economy">
    <h3 id="cv-h-economy">${icon("y-gold", "•", { size: 15 })}Economy</h3>
    ${gdpBlock(c, nat, m.cityList)}
    ${c.total_income == null ? "" : `<p class="cv-note">Total income (${c.total_income_year}):
      <b>${money(c.total_income)}</b>, people aged 15+ in private households with income ×
      their average total income (Census Profile, 25% sample).</p>`}
    <h4 class="cv-h4">Yields <span class="muted">rank among cities</span></h4>
    <div class="cv-yields">${yields}</div>
    <h4 class="cv-h4">GDP by industry</h4>
    <p class="muted cv-note">Not published. Statistics Canada publishes no GDP by industry for any
      city: Table 36-10-0468 gives each census metropolitan area's total only. Province figures
      are not shown in its place; the Workforce section below shows what residents do.</p>
    <p class="cv-note">${esc(nat.gdp_vintage)}, current dollars, Statistics Canada Table
      36-10-0468.</p>
  </section>`;
}

function medallion(id, fallback, bg, size = 18) {
  return `<span class="cv-med" style="--bg:${esc(bg)}">${icon(id, fallback, { size })}</span>`;
}

export function workforceSection(m) {
  const cards = m.inds.map((d) => {
    const spec = d.lq != null && d.lq >= 1.25;
    const tip = `${d.label}: ${int(d.jobs)} in the labour force (${pct(d.share)}; Canada `
      + `${pct(d.natShare)})`;
    return `<div class="cv-bld${spec ? " spec" : ""}" title="${esc(tip)}">
      ${medallion(d.icon, "•", d.color, 17)}
      <div class="cv-bld-t"><span class="cv-bld-n">${esc(d.short)}</span>
        <span class="cv-bld-v">${compact(d.jobs)} <small>${pct(d.share, 1)}</small></span></div>
      ${lqBadge(d.lq)}</div>`;
  }).join("");
  return `
  <section class="cv-sec" id="cv-workforce" data-sec="workforce" aria-labelledby="cv-h-workforce">
    <h3 id="cv-h-workforce">${icon("y-production", "•", { size: 15 })}Workforce</h3>
    <p class="cv-lead">The labour force of ${esc(m.city.name)} by industry sector, by where people
      live. <span class="cv-lq hi">×N</span> compares a sector's share with Canada's.</p>
    <div class="cv-blds">${cards || `<p class="muted cv-note">No industry data.</p>`}</div>
    <p class="cv-note">${esc(m.nation.vintage)}, Census Profile (NAICS 2017 sectors). The labour
      force includes unemployed people whose last job was in the sector. Districts use employed
      people by detailed industry: see Districts.</p>
  </section>`;
}

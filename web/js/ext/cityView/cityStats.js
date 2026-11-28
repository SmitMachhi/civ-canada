// The City View's Citizens section around the figure rows: population by year, the household and
// labour figures against Canada, the hex legend and the city's census divisions.
import { dollars, esc, int, pct } from "../../format.js";
import { compact, money, popShort } from "./fmt.js";
import { icon } from "../../ui/icon.js";
import { estMark } from "../../ui/estimate.js";
import { whyMark } from "../../ui/whyMark.js";
import { RENT_BURDEN } from "../../ui/infoPanel.js";
import { sparkline, meter, bar } from "./charts.js";
import { LAND } from "./model.js";
import { popSeries } from "./values.js";
import { citizensHtml } from "./citizens.js";
import { signed } from "./header.js";

// sub: the small line beside the value; by default Canada's value, left out when there is none.
function stat(ic, fb, label, v, nat, fmt, better, max,
    sub = nat != null ? `Canada ${fmt(nat)}` : "", tick = nat, why = "") {
  return `<div class="cv-stat"><div class="cv-stat-top"><span class="sl">`
    + `${icon(ic, fb, { size: 14 })}`
    + `${esc(label)}${whyMark(why)}</span><span class="sv"><b>${v == null ? "–" : fmt(v)}</b>`
    + `${sub ? `<small>${sub}</small>` : ""}</span></div>`
    + `${meter(v, tick, max ?? Math.max(v || 0, nat || 0) * 1.35, better)}</div>`;
}

function stats(c, n, rentText) {
  const share = c.employed / c.population, natShare = n.employed / n.population;
  const empSub = `${pct(share)} of residents · Canada ${pct(natShare)}`;
  return `<div class="cv-stats">
    ${stat("pop", "•", "Employed residents", c.employed, null, int, null, c.population, empSub,
      natShare * c.population)}
    ${stat("unemployment", "•", "Unemployment", c.unemployment, n.unemployment, (x) => pct(x),
      "low")}
    ${stat("l-income", "•", "Median household income (2020)", c.median_income, n.median_income,
      dollars, "high")}
    ${stat("l-homeownership", "•", "Median renter shelter cost / month", c.median_rent,
      n.median_rent, dollars, null)}
    ${stat("l-home", "•", "Median dwelling value", c.home_value, n.home_value, dollars, null)}
    ${stat("l-rent-burden", "•", RENT_BURDEN.label, c.rent_burden, n.rent_burden,
      (x) => pct(x), "low", undefined, undefined, undefined, rentText)
        .replace('class="cv-stat"', `class="cv-stat" title="${esc(rentText)}"`)}
  </div>`;
}

function tileLegend(m) {
  const counts = new Map();
  for (const t of m.tiles) {
    if (t.land) {
      counts.set(t.land.key, (counts.get(t.land.key) || 0) + 1);
    }
  }
  const items = LAND.filter((g) => counts.has(g.key)).map((g) => `<span class="cv-tl-i"><i `
    + `style="background:${esc(m.landColor(g.key))}"></i>${esc(g.label)} `
    + `<small>${counts.get(g.key)}</small></span>`).join("");
  const note = tileNote(m);
  return `<div class="cv-legend-tiles"><div class="cv-tl">${items}</div><p>${note}</p></div>`;
}

// What the map's city hexes show, with their combined residents when that is known.
function tileNote(m) {
  if (m.tiles.length <= 1) {
    return `This city fits inside one map hex (about ${compact(m.hexArea)} km²), shown with `
      + "its city.";
  }
  let together = "";
  if (m.residentsSum > 0) {
    together = `. Together the ${m.tiles.length} hexes hold ${compact(m.residentsSum)} people`
      + estMark(m.residentsEstimate);
  }
  return `On the map each city hex shows its <b>residents</b>${estMark(m.residentsEstimate)} and `
    + "its <b>main land use</b> (share of the hex's land)" + `${together}.`;
}

function densityText(v) {
  if (v == null) {
    return "–";
  }
  if (v < 10) {
    return v.toFixed(v < 1 ? 2 : 1);
  }
  return int(v);
}

/** The city's census divisions (first four digits of its member CSDs). */
export const cityDivisions = (c) => [...new Set(c.csds.map((s) => s.slice(0, 4)))];

/** Its census divisions from divisions.json (column-oriented), largest first. */
export function divisionsTable(m, data) {
  if (!data) {
    return `<p class="muted cv-note">The census division table is not available.</p>`;
  }
  const col = Object.fromEntries(data.columns.map((k, j) => [k, j]));
  const want = new Set(cityDivisions(m.city));
  const rows = data.rows.filter((r) => want.has(r[col.cduid]))
    .sort((a, b) => b[col.population] - a[col.population]);
  const maxPop = rows[0]?.[col.population] || 1;
  const show = rows.slice(0, 8);
  return `<div class="cv-ctable" role="table" aria-label="Census divisions">
    <div class="cv-cr cv-cr-h" role="row"><span role="columnheader">Division</span>
      <span role="columnheader">People</span><span role="columnheader">/km²</span>
      <span role="columnheader">Income</span></div>
    ${show.map((r) => `<div class="cv-cr" role="row"><span role="cell" class="cv-cn">
      ${esc(r[col.name])} <small>${esc(m.abbr.get(r[col.province]))}</small>
      ${bar(r[col.population] / maxPop, "var(--sc, #c9a45c)")}</span>
      <span role="cell">${compact(r[col.population])}</span>
      <span role="cell">${densityText(r[col.density])}</span>
      <span role="cell">${money(r[col.income])}</span></div>`).join("")}
    ${rows.length > show.length ? `<p class="muted cv-note">and ${rows.length - show.length}
      more.</p>` : ""}
    <p class="cv-note">${esc(data.vintage)}. A division can reach beyond the city.</p></div>`;
}

export function citizensSection(m) {
  const c = m.city, n = m.nation.nation;
  const series = popSeries(c);
  const ch = series.length >= 2 ? series.at(-1).value / series[0].value - 1 : null;
  const span = series.length ? `${series[0].year}–${series.at(-1).year}` : "";
  // the latest year may be the publisher's preliminary figure: say so beside what uses it
  const st = series.at(-1)?.status ? ` <small class="cv-st" title="${esc(m.nation.descriptions
    ?.pop_status || "")}">${esc(series.at(-1).status)}${whyMark(m.nation.descriptions
      ?.pop_status || "", 11)}</small>` : "";
  let change = "";
  if (ch != null) {
    change = `<span class="${ch >= 0 ? "good" : "bad"}">${signed(ch)}${st}</span>`;
  }
  return `
  <section class="cv-sec" id="cv-citizens" data-sec="citizens" aria-labelledby="cv-h-citizens">
    <h3 id="cv-h-citizens">${icon("pop", "•", { size: 15 })}Citizens</h3>
    <div class="cv-citizens" data-citizens>${citizensHtml(m, undefined)}</div>
    <h4 class="cv-h4">Population</h4>
    <div class="cv-card">
      <div class="cv-card-h"><span>Population ${span}${st}</span>${change}</div>
      ${sparkline(series, { fmt: (v) => popShort(v), title: `Population of ${c.name} by year` })}
      <p class="cv-note">Statistics Canada population estimates (July 1, 2021 boundaries). They
        differ from the 2021 Census count above.</p>
    </div>
    ${stats(c, n, m.nation.descriptions?.rent_burden || "")}
    ${tileLegend(m)}
    <h4 class="cv-h4">Census divisions <span class="muted">(${cityDivisions(c).length})</span></h4>
    <div class="cv-divisions" data-divisions><p class="muted cv-note">Loading census
      divisions…</p></div>
  </section>`;
}

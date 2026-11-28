// The City View's Resources (mapped sites on the city's hexes), Compare (the peers) and footer.
import { esc, int, pct } from "../../format.js";
import { compact, money, popShort } from "./fmt.js";
import { estMark } from "../../ui/estimate.js";
import { whyMark } from "../../ui/whyMark.js";
import { icon, glyph } from "../../ui/icon.js";
import { bar } from "./charts.js";
import { resourceValue } from "./values.js";
import { signed } from "./header.js";

function site(s, k) {
  const t = s.type, v = resourceValue(s.item, t, compact);
  // A site with no size figure (null) says so, never a blank or 0.
  const val = v ? esc(v) : `<small class="muted">not reported</small>`;
  return `<button type="button" class="cv-site" data-site="${k}" title="Fly to ${esc(s.item.name)}">
      <span class="cv-med" style="--bg:${esc(t.color)}">${glyph(t, 16)}</span>
      <span class="cv-site-t"><b>${esc(s.item.name)}</b><small>${esc(t.name)}</small>
        ${s.item.detail ? `<small class="cv-site-d">${esc(s.item.detail)}</small>` : ""}</span>
      <span class="cv-site-v">${val}<i aria-hidden="true">›</i>
      </span></button>`;
}

export function resourcesSection(m) {
  const n = m.sites.length;
  const mw = m.sites.filter((s) => s.type?.unit === "MW" && Number.isFinite(s.item.value))
    .reduce((a, s) => a + s.item.value, 0);
  let cap = "";
  if (mw) {
    const power = mw >= 1000 ? `${(mw / 1000).toFixed(1)} GW` : `${Math.round(mw)} MW`;
    cap = ` · ${power} of mapped generating capacity`;
  }
  let summary = `<p class="muted cv-note">No mapped resource sites in this city. Only large sites
      are mapped (each type has its rule).</p>`;
  if (n) {
    const plural = n === 1 ? "" : "s";
    summary = `<p class="cv-lead">${n} mapped site${plural}${cap}. Click one to fly there.</p>`;
  }
  return `
  <section class="cv-sec" id="cv-resources" data-sec="resources" aria-labelledby="cv-h-resources">
    <h3 id="cv-h-resources">${icon("resources", "•", { size: 15 })}Resources</h3>
    ${summary}
    <div class="cv-sites">${m.sites.map(site).join("")}</div>
    ${n ? `<p class="cv-note">Sites on one of the city's hexes. Mapped sites only, not the city's
      full capacity.</p>` : ""}
  </section>`;
}

const COMPARE = {
  size: [
    ["Population", (c) => c.population, (v) => popShort(v)],
    ["GDP / person", (c) => c.gdp_per_capita ?? null, money,
      (c) => c.estimates?.gdp ?? null],
    ["Income", (c) => c.median_income, money],
    ["Growth", (c) => (Number.isFinite(c.growth) ? c.growth : null), (v) => signed(v)],
  ],
  housing: [
    ["Home value", (c) => c.home_value, money],
    ["Rent / mo", (c) => c.median_rent, (v) => "$" + int(v)],
    ["Rent burden", (c) => c.rent_burden, (v) => pct(v, 0)],
    ["Jobless", (c) => c.unemployment, (v) => pct(v)],
  ],
};

// The bar colour of one compare cell: negative values warn, the city itself is gold.
function barColor(v, k) {
  if (v != null && v < 0) {
    return "#f08a6a";
  }
  return k === 0 ? "#ecd08e" : "#8fa6bd";
}

export function compareTable(m, set = "size") {
  const rows = [m.city, ...m.peers];
  const cols = COMPARE[set];
  // An estimate is shown but compared with nothing (nation.json rules.gdp_ranks): it draws no
  // bar and sets no bar's length.
  const unranked = (est, c) => !!(est && est(c));
  const max = cols.map(([, f, , est]) => Math.max(...rows.filter((c) => !unranked(est, c))
    .map((c) => Math.abs(f(c) ?? 0))) || 1);
  const name = (c, k) => (k === 0 ? `<b class="cv-cmp-n">${esc(c.name)}</b>`
    : `<button type="button" class="cv-cmp-n" data-peer="${esc(c.id)}" title="Open `
      + `${esc(c.full)} in the City View">${esc(c.name)}</button>`);
  const cells = (c, k) => cols.map(([, f, fmt, est], j) => {
    const v = f(c);
    const col = barColor(v, k);
    const mark = v != null && est ? estMark(est(c), 11) : "";
    const len = v == null || unranked(est, c) ? 0 : Math.abs(v) / max[j];
    const why = unranked(est, c) ? m.nation.gdp_ranks?.unranked || "" : "";
    return `<span role="cell"${why ? ` title="${esc(why)}"` : ""}><em>${v == null ? "–"
      : esc(fmt(v))}${mark}${whyMark(why, 11)}</em>`
      + `${bar(len, col)}</span>`;
  }).join("");
  // A city whose GDP has no GDP per person says why under the table (cities.json missing).
  const missing = cols.some(([l]) => l === "GDP / person")
    ? rows.filter((c) => c.gdp != null && c.gdp_per_capita == null && c.missing?.gdp_per_capita)
      .map((c) => `<p class="muted cv-note">${esc(c.name)}: ${esc(c.missing.gdp_per_capita)}</p>`)
    : [];
  return `<div class="cv-cmp" role="table" aria-label="${esc(m.city.name)} and its peers">
    <div class="cv-cmp-r cv-cmp-h" role="row"><span role="columnheader">City</span>
      ${cols.map(([l]) => `<span role="columnheader">${esc(l)}</span>`).join("")}</div>
    ${rows.map((c, k) => `<div class="cv-cmp-r${k === 0 ? " me" : ""}" role="row">
      <span role="cell">${name(c, k)}<small>${esc(c.provinces.map((p) => m.abbr.get(p))
        .join("–"))}</small></span>${cells(c, k)}</div>`).join("")}
  </div>${missing.join("")}`;
}

export function compareSection(m) {
  return `
  <section class="cv-sec" id="cv-compare" data-sec="compare" aria-labelledby="cv-h-compare">
    <h3 id="cv-h-compare">${icon("layers", "•", { size: 15 })}Compare</h3>
    <p class="cv-lead">The ${m.peers.length} cities closest in population. Click one to open it.</p>
    <div class="cv-seg" role="group" aria-label="Metrics">
      <button type="button" data-set="size" aria-pressed="true">Size &amp; wealth</button>
      <button type="button" data-set="housing" aria-pressed="false">Housing &amp; jobs</button>
    </div>
    <div data-compare>${compareTable(m, "size")}</div>
  </section>`;
}

export function footer(m) {
  return `<div class="cv-foot">Sources: Statistics Canada, ${esc(m.nation.vintage)} (Census
    Profile and the 98-10 tables named in each section); ${esc(m.nation.gdp_vintage)} (census
    metropolitan areas only); population estimates; the map's resource sites. Ranks are among the
    ${m.cityList.length} cities on the map that have the figure; ${esc(m.nation.rules
      ?.gdp_ranks || "")} <a href="#" data-pedia>Almanac ›</a></div>`;
}

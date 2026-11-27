import { css } from "../color.js";
import { esc, popShort } from "../format.js";
import { isCapital } from "../world.js";
import { icon } from "./icon.js";
import { energySection } from "./provinceEnergy.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel } from "./infoPanel.js";

const capIcon = icon("capital", "•", { size: 12, title: "National capital" });

/**
 * Opens the panel for province `idx` (index into world.json provinces / provinces.json).
 * ctx: {w, nation, provinces (provinces.json or null), cities, onClose, onPedia, onCity(city)}
 */
export function openProvincePanel(idx, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const geo = w.raw.provinces[idx] || {};
  // provinces.json is in the same order as world.json provinces; fall back to matching by pruid.
  let st = ctx.provinces?.[idx];
  if (st && geo.pruid && st.pruid && st.pruid !== geo.pruid) st = ctx.provinces.find((s) => s.pruid === geo.pruid);
  st = st || { ...geo };
  const name = st.name || geo.name || "Province";
  const unit = st.territory ? "territory" : "province";
  const abbr = st.abbr || geo.abbr || "";
  const count = ctx.provinces?.length || w.raw.provinces.length;

  const abbrOf = (pruid) => w.raw.provinces.find((p) => p.pruid === pruid)?.abbr || pruid;
  const cities = (ctx.cities || []).filter((c) => (c.provinces || []).includes(geo.pruid));
  cities.length = Math.min(cities.length, 8);
  const cityRows = cities.length
    ? `<div class="city-list">${cities
        .map((c) => {
          const multi = (c.provinces || []).length > 1 ? `<span class="muted"> · ${esc(c.provinces.map(abbrOf).join("–"))}</span>` : "";
          return `<button class="city-row" data-city="${esc(c.id)}" title="${esc(c.full || c.name)}">
            <span class="cr-name">${isCapital(c) ? `${capIcon} ` : ""}${esc(c.name)}${multi}</span>
            <span class="cr-pop">${popShort(c.population)}</span><span class="cr-go" aria-hidden="true">›</span></button>`;
        })
        .join("")}</div>`
    : `<p class="muted">No census metropolitan area or agglomeration in this ${unit}.</p>`;

  const hasEcon = st.population != null || st.yields;
  showPanel({
    kind: "province",
    territory: !!st.territory,
    stripe: css(w.provinceColor[idx] || [190, 190, 190]),
    title: name,
    sub: `${esc(abbr)}${geo.pruid ? ` · PRUID ${esc(geo.pruid)}` : ""}`,
    headExtra: hasEcon ? popLine(st, growthSpan(st, n)) : "",
    sections: [
      st.yields && { title: "Yields · rank among provinces and territories", html: `<div class="yield-grid">${yieldGrid(nation, st.yields, st.ranks, count)}</div>` },
      hasEcon && { title: "Amenities &amp; Housing", html: amenities(st, n) + gdpRow(st) },
      st.jobs && { title: "Top industries · labour force", html: industries(st, nation, 8) },
      { title: "Biggest cities", html: cityRows },
      hasEcon && energySection(st.energy),
      !hasEcon && { title: "Data", html: `<p class="muted">Statistics are not in this data build (provinces.json is missing).</p>` },
    ],
    foot: `Source: ${esc(nation.vintage)}${nation.gdp_vintage ? `; GDP: ${esc(nation.gdp_vintage)}` : ""}. Ranks are among the ${count} provinces and territories (1 = largest).`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-city]").forEach((b) => {
        b.onclick = () => {
          const c = ctx.cities.find((x) => x.id === b.dataset.city);
          if (c) ctx.onCity(c);
        };
      });
    },
  });
}

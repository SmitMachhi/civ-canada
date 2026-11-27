import { css } from "../color.js";
import { esc } from "../format.js";
import { isCapital } from "../world.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel, hidePanel } from "./infoPanel.js";

/**
 * ctx: {w, nation, onClose, onPedia, onProvince(provinceIndex)}
 */
export function openCityPanel(city, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const owner = city.cell != null ? w.raw.owner[city.cell] : -1;
  const col = css(w.provinceColor[owner] || [190, 190, 190]);

  // The city's provinces (pruids) as links to their province panels, labelled by abbreviation.
  const provinces = (city.provinces || [])
    .map((pruid) => ({ pruid, i: w.raw.provinces.findIndex((s) => s.pruid === pruid) }))
    .map(({ pruid, i }) => ({ abbr: i >= 0 ? w.raw.provinces[i].abbr : pruid, i }))
    .map(({ abbr, i }) => (i >= 0 && ctx.onProvince
      ? `<button class="chip" data-state="${i}" title="Open ${esc(w.raw.provinces[i].name)}">${esc(abbr)}</button>`
      : `<span class="chip">${esc(abbr)}</span>`))
    .join("");

  const growth = growthSpan(city, n);

  showPanel({
    kind: "city",
    stripe: col,
    title: city.name,
    titleHtml: `${isCapital(city) ? `<span class="cap" title="National capital">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${provinces ? `<div class="chips">${provinces}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "Yields", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "Amenities &amp; Housing", html: amenities(city, n) + gdpRow(city) },
      { title: "Districts · where people work", html: industries(city, nation) },
    ],
    foot: `Source: ${esc(nation.vintage)} (tables C24030, B19025, B19013, B25064, B25077, B23025)${nation.gdp_vintage ? `; GDP: ${esc(nation.gdp_vintage)}` : ""}.
      Green ×N = this industry's share of jobs is N× the U.S. share.`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onProvince(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;

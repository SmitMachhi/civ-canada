import { css } from "../color.js";
import { esc } from "../format.js";
import { isCapital } from "../world.js";
import { icon } from "./icon.js";
import { whyMark } from "./whyMark.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, totalIncomeRow }
  from "./infoPanel.js";
import { showPanel, hidePanel } from "./panelSheet.js";

// The city's provinces (pruids) as links to their province panels, labelled by abbreviation.
function provinceChips(city, ctx) {
  const provs = ctx.w.raw.provinces;
  const chip = (abbr, i) => {
    if (!(i >= 0 && ctx.onProvince)) {
      return `<span class="chip">${esc(abbr)}</span>`;
    }
    const tip = `Open ${esc(provs[i].name)}`;
    return `<button class="chip" data-province="${i}" title="${tip}">${esc(abbr)}</button>`;
  };
  return (city.provinces || [])
    .map((pruid) => ({ pruid, i: provs.findIndex((s) => s.pruid === pruid) }))
    .map(({ pruid, i }) => chip(i >= 0 ? provs[i].abbr : pruid, i))
    .join("");
}

// CMA or CA (cities.json `metro`); a fill city is one census subdivision (a 7-digit id).
function censusUnit(city) {
  if (city.metro) {
    return ["CMA", "Census metropolitan area"];
  }
  if (String(city.id).length === 7) {
    return ["CSD", "Census subdivision"];
  }
  return ["CA", "Census agglomeration"];
}

/**
 * ctx: {w, nation, onClose, onPedia, onProvince(provinceIndex)}
 */
export function openCityPanel(city, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const owner = city.cell != null ? w.raw.owner[city.cell] : -1;
  const col = css(w.provinceColor[owner] || [190, 190, 190]);
  const provinces = provinceChips(city, ctx);
  const chips = provinces ? `<div class="chips">${provinces}</div>` : "";

  const growth = growthSpan(city, n);
  const [unit, unitName] = censusUnit(city);
  const unitTag = ` · <abbr title="${unitName}">${unit}</abbr>`;
  const capIcon = icon("capital", "•", { size: 18 });
  const capTag = `<span class="cap" title="National capital">${capIcon}</span> `;
  const cap = isCapital(city) ? capTag : "";
  // A provincial or territorial seat of government (cities.json `seat`, nation.json rules.seat).
  const seatOf = w.raw.provinces.find((p) => p.pruid === city.seat)?.name;
  const seat = seatOf ? `<div class="seat" title="${esc(nation.rules?.seat || "")}">`
    + `${icon("capital", "•", { size: 13 })} Seat of government of ${esc(seatOf)}`
    + `${whyMark(nation.rules?.seat || "")}</div>` : "";
  const gdp = nation.gdp_vintage ? `; GDP: ${esc(nation.gdp_vintage)}` : "";

  showPanel({
    kind: "city",
    stripe: col,
    title: city.name,
    titleHtml: `${cap}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${unitTag}${chips}${seat}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "Yields", html: `<div class="yield-grid">`
        + `${yieldGrid(nation, city.yields, null, 0, city.estimates?.gdp)}</div>` },
      { title: "Amenities &amp; Housing",
        html: amenities(city, n, nation.descriptions?.rent_burden) + gdpRow(city)
          + totalIncomeRow(city) },
      { title: "Labour force by industry", html: industries(city, nation), id: "industries" },
    ],
    foot: `Source: Census Profile, ${esc(nation.vintage)}${gdp}.
      Green ×N = this industry's share of the labour force is N× Canada's.`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-province]").forEach((b) => {
        b.onclick = () => ctx.onProvince(+b.dataset.province);
      });
    },
  });
}

export const closeCityPanel = hidePanel;

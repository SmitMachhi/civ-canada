// Almanac pages that explain the map: About, Yields, Provinces and Terrain. Each page is a
// function of the app data that returns the page's HTML.
import { resolveTables } from "../../terrain.js";
import { esc } from "../../format.js";
import { icon, glyph } from "../icon.js";
import { authorLinks } from "../../app/author.js";

const COVER_ICON = {
  forest_deciduous: "l-forest", forest_evergreen: "l-forest", forest_mixed: "l-forest",
  cropland: "l-farmland", pasture: "l-farmland", urban: "l-developed",
};

export const h2 = (ic, fb, text) =>
  `<h2>${icon(ic, fb, { size: 24 })}<span>${esc(text)}</span></h2>`;

// A file's selection rules (data.nation.rules, resources.json rules), one muted paragraph each.
export const ruleParas = (rules) =>
  Object.values(rules || {}).map((r) => `<p class="muted">${esc(r)}</p>`).join("");

// Which province or territory and which census division a hex takes: world.json rules.
export const hexRules = (data) => ["province", "division"]
  .map((k) => data.world.rules?.[k]).filter(Boolean).map((r) => `<p>${esc(r)}</p>`).join("");

export const aboutPage = (data) => `
      ${h2("pedia", "📖", "About this map")}
      <p>This is Canada, drawn like a strategy game. Nothing is invented: every tile, city and
      number comes from public data, listed under <i>Sources</i>.</p>
      <h4>How it's built</h4>
      <p>All 10 provinces and 3 territories are projected (Albers equal-area, Statistics Canada's
      parameters) and cut into ${data.world.grid.cols}×${data.world.grid.rows} hexes, each
      ${data.world.grid.radius * 2} km corner to corner. Terrain comes from elevation samples
      inside each hex.</p>
      ${hexRules(data)}
      <p><b>Cities</b> are the census metropolitan areas (CMAs) and census agglomerations (CAs) of
      the 2021 Census, placed at their principal census subdivision. A province or territory with
      none gets its most populous census subdivision. A city's numbers cover the whole CMA or CA,
      not just the city proper.</p>
      ${ruleParas(data.nation.rules)}
      <h4>Controls</h4>
      <p>Drag or arrow keys / WASD to pan · scroll, +/– or double-click to zoom · click a city or
      a province to open it · / or ⌘K to search · L to cycle lenses · R to show or hide resources ·
      ? for all shortcuts · Esc to close.</p>
      <p>The address bar always holds a link to what you're looking at (lens, selection and view);
      use <i>Share</i> to copy it or to download a picture.</p>
      <p class="muted">Based on a project by Andrej Karpathy (MIT).</p>
      ${authorLinks()}`;

function yieldRow(y) {
  const color = esc(y.color);
  const gdp = y.key === "gold" ? " (GDP)" : "";
  return `<tr><td class="ic" style="color:${color}">${glyph(y, 26)}</td>` +
    `<td><b style="color:${color}">${esc(y.label)}${gdp}</b><br>${esc(y.description)}</td></tr>`;
}

export const yieldsPage = (data) => `
      ${h2("y-production", "⚙️", "Yields")}
      <p>Civilization's yields mapped onto real measures. Labour-force yields count the labour force
      aged 15+ by industry, where people <i>live</i>, not where they work (it includes unemployed
      people whose last job was in that industry). <b>Gold is GDP</b> at basic prices: output per
      year, counted where the work is done, published for CMAs only. Money is in Canadian
      dollars.</p>
      <table>${data.nation.yields.map(yieldRow).join("")}</table>
      <h4>Amenities &amp; housing</h4>
      <p>Unemployment = unemployed ÷ labour force aged 15+. Renter cost is the median monthly
      shelter cost of renter households; dwelling value is the median value owners report. Rent ÷
      income = renter cost × 12 ÷ median household income (2020 incomes): a rough affordability
      signal, not a household-level burden rate. Population change is 2016 to 2021, both census
      counts on 2021 boundaries.</p>`;

export function provincesPage(data) {
  const gdp = data.nation.gdp_vintage ? `; GDP from ${esc(data.nation.gdp_vintage)}` : "";
  const none = "<p class=\"muted\">This data build has no provinces.json, so province panels " +
    "show names and cities only.</p>";
  return `
      ${h2("terrain", "🗺️", "Provinces and territories")}
      <p>Click any land hex without a city to open its province or territory. Its numbers are its
      own totals and medians from the same tables as the cities
      (${esc(data.nation.vintage)}${gdp}),
      not the sum of its cities, so rural areas count too.</p>
      <p><b>Ranks</b> ("#3 of 13") compare the 10 provinces and 3 territories; 1 is the largest.</p>
      <p>CMAs and CAs that cross a provincial border (Ottawa - Gatineau, Lloydminster) are listed
      under every province they touch, with their whole-area numbers.</p>
      ${data.provinces ? "" : none}`;
}

const RELIEF =
  "<p>Each hex averages the ETOPO1 elevation samples inside it. Relief comes from the " +
  "mean elevation and roughness\n      (standard deviation) of those samples; shading " +
  "comes from elevation differences with neighbouring hexes, lit from " +
  "the\n      north-west.</p>";
const COVER =
  "<p>The base colour of each hex is its dominant land-cover group: the largest group " +
  "among the land samples inside it.\n           Small symbols show the mix: trees scale " +
  "with the forest share, and fields, reeds, shrubs and grass tufts mark " +
  "farmland,\n           wetland, scrub and grassland.</p>";
const NO_COVER =
  "<p class=\"muted\">This data build has no land-cover layer yet; land is coloured by " +
  "elevation.</p>";

function terrainRow(x) {
  const swatch = x.color ? `<span class="swatch" style="background:${esc(x.color)}"></span>` : "";
  const ic = COVER_ICON[x.key] ? icon(COVER_ICON[x.key], "", { size: 15 }) + " " : "";
  const rule = esc(x.rule || "");
  return `<tr><td class="nm">${swatch}${ic}<b>${esc(x.name)}</b></td><td>${rule}</td></tr>`;
}

export function terrainPage(data) {
  const t = data.w?.tables || resolveTables(data.world.tables);
  const hasCover = Array.isArray(data.world.cover);
  const coverRows = hasCover ? t.cover.filter((x) => x.id > 0).map(terrainRow).join("") : "";
  return `
      ${h2("terrain", "🗺️", "Terrain")}
      ${RELIEF}
      <h4>${icon("l-forest", "🌲", { size: 16 })} Land cover</h4>
      ${hasCover
        ? `${COVER}
           <table>${coverRows}</table>`
        : NO_COVER}
      <h4>Relief</h4>
      <table>${t.relief.map(terrainRow).join("")}</table>
      <h4>${icon("r-hydro", "💧", { size: 16 })} Water</h4>
      <table>${t.water.filter((x) => x.id > 0).map(terrainRow).join("")}</table>
      <h4>Beyond the borders</h4>
      <p class="muted">Foreign land (the United States with Alaska, Greenland, Saint Pierre and
      Miquelon, Iceland) is drawn under a light fog: it is shown for context and not mapped in
      detail.</p>`;
}

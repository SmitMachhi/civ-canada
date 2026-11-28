// Economy advisor ("Treasurer"): GDP by industry for Canada and each province or territory
// (Table 36-10-0487), city GDP on the map (36-10-0468, CMAs only), leaders, specialisation and
// growth against output.
import { esc, fin, ratio } from "../core/util.js";
import { money, pct } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { selectBox } from "../core/controls.js";
import { section, sourcesHtml, tiles } from "../core/view.js";
import { advIcon } from "../core/dom.js";
import { gdpPerPerson } from "../../../ui/infoPanel.js";
import { cityMap, leaders } from "./economyCities.js";
import { specialisation } from "./economySpec.js";

const IND_ICON = { BS210: "i-mining", BS220: "i-utilities", BS3A0: "i-manufacturing",
  BS410: "i-wholesale", BS4A0: "i-retail", BS4B0: "i-transportation", BS510: "i-information",
  BS5B0: "i-finance", BS540: "i-professional", BS560: "i-admin", BS620: "i-health",
  GS620: "i-health", BS720: "i-accommodation", BS810: "i-other", GS911: "i-public_admin",
  GS912: "i-public_admin", GS913: "i-public_admin", GS914: "i-public_admin" };

function headline(E) {
  const { nation, nat } = E;
  const top = topIndustry(E, nat);
  E.el.insertAdjacentHTML("beforeend", tiles([
    { label: `GDP ${nat.gdp_year}`, value: money(nat.gdp), sub: "basic prices, current dollars" },
    { label: "Per person", value: money(gdpPerPerson(nat)),
      sub: `GDP ${nat.gdp_year} ÷ July 1, ${nat.gdp_year} population estimate` },
    { label: `Largest industry ${nat.gdp_industry_year}`,
      value: top ? pct(top.v / nat.gdp_industry_total) : "–", sub: top ? top.name : "" },
  ]));
}

function topIndustry(E, geo) {
  const by = geo.gdp_by_industry || {};
  let best = null;
  for (const i of E.nation.gdp_industries || []) {
    if (fin(by[i.code]) && (!best || by[i.code] > best.v)) {
      best = { ...i, v: by[i.code] };
    }
  }
  return best;
}

/** The provinces where an industry is the largest share of GDP (top 4), for the map. */
function provincesFor(E, code) {
  return E.app.data.provinces.map((p, i) => ({ i, v: ratio(p.gdp_by_industry?.[code],
    p.gdp_industry_total) })).filter((x) => fin(x.v)).sort((a, b) => b.v - a.v).slice(0, 4);
}

function industryRows(E, geo) {
  const by = geo.gdp_by_industry || {}, tot = geo.gdp_industry_total;
  return (E.nation.gdp_industries || []).filter((i) => fin(by[i.code]))
    .sort((a, b) => by[b.code] - by[a.code]).map((i) => ({ key: i.code, label: i.name,
      value: by[i.code], text: money(by[i.code]), sub: pct(by[i.code] / tot),
      icon: advIcon(IND_ICON[i.code]), sector: i.sector, plain: i.sector ? null : i.no_sector }));
}

/** Why the plain rows have no city ranking: nation.json's reasons, each with its rows. */
function plainNote(rows) {
  const by = new Map();
  for (const r of rows.filter((x) => x.plain)) {
    by.set(r.plain, [...(by.get(r.plain) || []), r]);
  }
  if (!by.size) {
    return "";
  }
  const n = [...by.values()].flat().length;
  return `<details class="csl-why"><summary class="csl-note">Why ${n} industries have no city `
    + `ranking</summary>${[...by].map(([why, list]) => `<p class="csl-note"><b>${esc(list
      .map((r) => r.label).join("; "))}</b>: ${esc(why)}</p>`).join("")}</details>`;
}

function drawIndustries(E, host, geo) {
  host.innerHTML = "";
  const rows = industryRows(E, geo);
  const missing = (E.nation.gdp_industries || [])
    .filter((i) => !fin(geo.gdp_by_industry?.[i.code]));
  E.indBars = barList(host, {
    rows, ariaLabel: "GDP by industry",
    onHover: (r) => {
      if (!r) {
        return E.link.hover(null);
      }
      const top = provincesFor(E, r.key);
      E.link.hover({ provinces: new Set(top.map((x) => x.i)), dimOthers: true,
        label: `${r.label}: largest shares` });
    },
    onClick: (r) => {
      if (!r.sector) {
        return;
      }
      E.setIndustry(r.sector);
      E.specBody.scrollIntoView({ behavior: "smooth", block: "start" });
    },
  });
  E.indBars.setSelected(rows.find((r) => r.sector && r.sector === E.industry)?.key ?? null);
  host.insertAdjacentHTML("beforeend", plainNote(rows));
  if (missing.length) {
    host.insertAdjacentHTML("beforeend", `<p class="csl-note">No row published here: ${esc(
      missing.map((i) => i.name).join(", "))}.</p>`);
  }
}

function industries(E) {
  const body = section(E.el, { title: "GDP by industry", kicker: E.nation.gdp_industry_vintage,
    note: "Value added by each industry where the work is done, as Statistics Canada publishes "
      + "the first level of Table 36-10-0487 (business industries, owner-occupied dwellings, "
      + "non-profit institutions and government services). Hover an industry to light up the "
      + "four provinces or territories where it is the largest share of GDP; click a whole "
      + "industry sector to rank the cities that specialise in it." });
  const provinces = E.app.data.provinces;
  const host = document.createElement("div");
  selectBox(body, { label: "For", value: "CA", onChange: (v) => {
    const p = provinces.find((x) => x.pruid === v);
    drawIndustries(E, host, p || E.nat);
    E.forProvince = p ? provinces.indexOf(p) : null;
    E.refreshBase();
  }, options: [{ value: "CA", label: "Canada" },
    ...provinces.map((p) => ({ value: p.pruid, label: p.name }))] });
  body.appendChild(host);
  drawIndustries(E, host, E.nat);
}

export function mount(ctx) {
  const { app } = ctx;
  const nation = app.data.nation;
  const E = { ...ctx, nation, nat: nation.nation || {}, cities: ctx.data.levels.cities };
  headline(E);
  industries(E);
  cityMap(E);
  leaders(E);
  specialisation(E);
  E.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ["gdp_industry", "metro_gdp",
    "income_metros", "census_profile"], [
    "GDP by industry is the 2023 table (36-10-0487); GDP totals for cities and the tiles are the "
      + "2022 table (36-10-0468). Both are at basic prices, but they are different years: "
      + "shares are always taken of the same table's total.",
    "GDP is counted where the work is done; the labour force by industry and specialisation "
      + "are counted where people live (2021 Census), so a commuter town's labour force counts "
      + "in its own city.",
    "Census counts are from May 2021, during COVID-19.",
    "GDP of the cities outside the 41 census metropolitan areas is an estimate: each "
      + "province's published GDP outside its metropolitan areas, shared out by employed "
      + "residents; its mark gives the method and how far off it is.",
  ], [
    "GDP by industry for any city: no public table, so the industry chart is for Canada and the "
      + "provinces and territories only.",
  ]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? E.cities.rowAtCell(h.cell) : null;
      E.scatter?.setHot(r ? r.key : null);
      E.specTable?.setHot(r ? r.key : null);
    },
    onEscape: () => E.clearBrush?.() === true,
  };
}

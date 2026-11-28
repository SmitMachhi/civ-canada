// Prosperity and Housing advisor ("Steward of the Hearth"): income against home values, low
// income, rents and unemployment (2021 Census).
import { esc } from "../core/util.js";
import { count3, dollars, money, pct } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { segmented } from "../core/controls.js";
import { h4, section, sourcesHtml, tiles } from "../core/view.js";
import { topBy } from "../core/util.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";
import { afford, lowIncome } from "./prosperityHomes.js";

const CITY_MIN = 100000;
const BIG_CITY = 250000;

function rent(H) {
  const cities = H.data.levels.cities;
  const body = section(H.el, { title: "Rent burden by city", note: "12 × median renter "
    + `shelter cost ÷ median household income, for cities of ${count3(CITY_MIN)}+ people. A `
    + "ratio of two medians: renters usually earn less than the median household, so their "
    + "real burden is higher." });
  const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name,
    sub: `${dollars(x.r.v.median_rent)}/mo`, value: x.v, text: pct(x.v), row: x.r }));
  const o = { onHover: (r) => H.link.hover(r ? rowsHighlight(cities, [r.row]) : null),
    onClick: (r) => cities.focus(r.row) };
  const hi = topBy(cities.rows, (r) => r.v.rent_burden, { n: 10, min: CITY_MIN });
  const lo = topBy(cities.rows, (r) => r.v.rent_burden, { n: 5, min: CITY_MIN, asc: true });
  const max = Math.max(...hi.map((x) => x.v));
  body.insertAdjacentHTML("beforeend", h4("Heaviest"));
  barList(body, { ...o, rows: mk(hi), max, ariaLabel: "Heaviest rent burden" });
  body.insertAdjacentHTML("beforeend", h4("Lightest"));
  barList(body, { ...o, rows: mk(lo), max, ariaLabel: "Lightest rent burden" });
}

/** Unemployment tone against the national rate: more than 3% above is bad, 3% below good. */
function toneVs(v, ca) {
  if (v > ca * 1.03) {
    return "bad";
  }
  if (v < ca * 0.97) {
    return "good";
  }
  return null;
}

function drawUnemployment(H, host, level) {
  host.innerHTML = "";
  const lv = H.data.levels[level], ca = H.data.nat.unemployment;
  const min = level === "cities" ? BIG_CITY : 0;
  const high = topBy(lv.rows, (r) => r.v.unemployment, { n: 8, min });
  const low = topBy(lv.rows, (r) => r.v.unemployment, { n: 8, min, asc: true });
  const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name,
    sub: level === "cities" ? x.r.sub : "", value: x.v, text: pct(x.v), row: x.r,
    tone: toneVs(x.v, ca) }));
  const o = { max: Math.max(...high.map((x) => x.v)), onClick: (r) => lv.focus(r.row),
    onHover: (r) => H.link.hover(r ? rowsHighlight(lv, [r.row]) : null) };
  host.insertAdjacentHTML("beforeend", h4("Highest"));
  barList(host, { ...o, rows: mk(high) });
  host.insertAdjacentHTML("beforeend", h4("Lowest"));
  barList(host, { ...o, rows: mk(low) });
}

function unemployment(H) {
  const body = section(H.el, { title: "Unemployment", note: "Unemployed ÷ labour force aged "
    + `15+, ${esc(H.data.vintage)} (May 2021, during COVID-19). Cities of ${count3(BIG_CITY)}+ `
    + "people." });
  const host = el("div");
  segmented(body, { label: "Areas", value: "provinces", options: [{ value: "provinces",
    label: "Provinces and territories" }, { value: "cities", label: "Large cities" }],
  onChange: (v) => drawUnemployment(H, host, v) });
  body.appendChild(host);
  drawUnemployment(H, host, "provinces");
}

export function mount(ctx) {
  const H = { ...ctx };
  const n = ctx.data.nat;
  H.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Median income", value: dollars(n.median_income), sub: "per household, 2020" },
    { label: "Median dwelling", value: money(n.home_value),
      sub: `${(n.home_value / n.median_income).toFixed(1)}× income` },
    { label: "Unemployment", value: pct(n.unemployment), sub: "May 2021" },
  ]));
  afford(H);
  lowIncome(H);
  rent(H);
  unemployment(H);
  H.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ["census_profile",
    "profile_divisions"], [
    "Dwelling values are owners' own estimates of what their home would sell for, not sale "
      + "prices.",
    "Rent ÷ income compares two medians from different households; it is a rough guide, not "
      + "the share of renters who are cost-burdened.",
    "Low income uses LIM-AT, a relative line (half the median adjusted after-tax income), the "
      + "same everywhere; it is not a poverty line and is not adjusted for local costs.",
    "Incomes are for 2020, a year of pandemic benefits.",
  ]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? H.lv().rowAtCell(h.cell) : null;
      H.scatter.setHot(r ? r.key : null);
      H.table.setHot(r ? r.key : null);
      const d = h.cell >= 0 ? ctx.data.levels.divisions.rowAtCell(h.cell) : null;
      H.hist.setHot(d ? H.hist.binOf(d.v.low_income)?.i ?? null : null);
    },
    onEscape: () => H.clearSel() === true,
  };
}

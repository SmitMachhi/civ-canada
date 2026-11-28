// Economy: the cities' GDP on the map and the leading cities table.
import { esc, fin, robustDomain } from "../core/util.js";
import { estMark } from "../../../ui/estimate.js";
import { RAMPS, colorScale } from "../core/color.js";
import { count3, money, signedPct } from "../core/fmt.js";
import { rampLegend, sizeLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { section } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";

export const CITY_MIN = 100000;

const nameCol = { key: "name", label: "City", align: "l", value: (r) => r.name,
  html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` };

function bubbleTip(b) {
  const v = b.row.v;
  const est = b.row.est;
  return `<b>${esc(b.row.name)}</b> <span class="sub">${esc(b.row.sub)}</span><br>GDP
    <b>${money(v.gdp)}</b>${estMark(est?.gdp)} · per person
    <b>${money(v.gdp_pc)}</b>${estMark(est?.gdp_pc)}<br>${count3(v.population)} people`;
}

export function cityMap(E) {
  const { app, cities, link } = E;
  const rows = cities.rows.filter((r) => fin(r.v.gdp));
  const estIds = rows.find((r) => r.est?.gdp)?.est.gdp;
  const mark = estIds ? ` ${estMark(estIds)}` : "";
  const body = section(E.el, { title: "City economies on the map", note: "Each circle is a city: "
    + "its area is its GDP (2022), its colour GDP per person. Filled circles are the 41 census "
    + `metropolitan areas with a published GDP; rings are the other cities, whose GDP is an `
    + `estimate${mark}` });
  const dom = robustDomain(rows.map((r) => r.v.gdp_pc), 0.03, true) || [40000, 120000];
  const color = colorScale({ type: "seq", domain: dom, ramp: RAMPS.gold });
  const gMax = Math.max(...rows.map((r) => r.v.gdp));
  E.circles = E.bubbles("gdp", { rMax: 30, minR: 1.5, alpha: 0.6, tip: bubbleTip,
    onHover: (b) => {
      E.table?.setHot(b ? b.key : null);
      E.scatter?.setHot(b ? b.key : null);
      link.hover(b ? rowsHighlight(cities, [b.row]) : null);
    },
    onClick: (b) => app.selectCity(b.row.ref) });
  const g = app.w.grid;
  const items = rows.map((r) => ({ key: r.key, x: g.cx(r.ref.cell), y: g.cy(r.ref.cell),
    value: r.v.gdp, color: color(r.v.gdp_pc), row: r, hollow: !!r.est }));
  E.circles.set(items, { vMax: gMax });
  const check = el("label", "csl-check", `<input type="checkbox" checked> Show GDP circles`);
  check.querySelector("input").addEventListener("change", (e) =>
    E.circles.set(e.target.checked ? items : [], { vMax: gMax }));
  body.appendChild(check);
  body.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.gold, domain: dom, fmt: money,
    label: "GDP per person" }) + sizeLegend([1e10, 1e11].filter((v) => v <= gMax),
    (v) => 30 * Math.sqrt(v / gMax), money, "Circle area = GDP (at the home zoom)"));
}

export function leaders(E) {
  const { app, cities, link } = E;
  const note = `GDP is published for the 41 CMAs; the other cities' GDP is an estimate. Growth `
    + `ranks cities of ${count3(CITY_MIN)}+ people (2021 Census against 2016, same boundaries). `
    + "Total income (2020, every city) is income recipients aged 15+ × their average total "
    + `income. ${esc(E.nation.rules?.gdp_ranks || "")}`;
  const body = section(E.el, { title: "Leading cities", note });
  const withGdp = cities.rows.filter((r) => fin(r.v.gdp));
  const big = cities.rows.filter((r) => (r.v.population || 0) >= CITY_MIN);
  const gMax = Math.max(...withGdp.map((r) => r.v.gdp));
  const cols = [nameCol,
    { key: "gdp", label: "GDP", value: (r) => r.v.gdp, text: (r) => money(r.v.gdp),
      bar: { max: gMax, color: "rgba(224,181,76,.35)" } },
    { key: "gdp_pc", label: "Per person", value: (r) => r.v.gdp_pc,
      text: (r) => money(r.v.gdp_pc) },
    { key: "growth", label: "Growth", value: (r) => r.v.growth,
      text: (r) => signedPct(r.v.growth) },
    { key: "total_income", label: "Total income", value: (r) => r.v.total_income,
      text: (r) => money(r.v.total_income) },
  ];
  const withIncome = cities.rows.filter((r) => fin(r.v.total_income));
  segmented(body, { label: "Rank by", value: "gdp", options: [
    { value: "gdp", label: "Largest GDP" }, { value: "gdp_pc", label: "GDP per person" },
    { value: "growth", label: "Fastest growing" },
    { value: "total_income", label: "Total income" }],
  onChange: (v) => {
    const byKey = { growth: big, total_income: withIncome };
    E.table.setRows(byKey[v] ?? withGdp);
    E.table.setColumns(cols, { key: v, dir: "desc" });
  } });
  E.table = createTable(body, { caption: "Cities by GDP", columns: cols, rows: withGdp,
    sort: { key: "gdp", dir: "desc" }, rank: true, maxHeight: 280, search: "Search cities",
    unranked: E.nation.gdp_ranks?.unranked,
    onHover: (r) => {
      link.hover(r ? rowsHighlight(cities, [r]) : null);
      E.circles.setHot(r ? r.key : null);
      E.scatter?.setHot(r ? r.key : null);
    },
    onClick: (r) => app.selectCity(r.ref) });
}

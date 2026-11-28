// Prosperity: what a home costs (home value against income) and low income by division.
import { esc, fin, topBy } from "../core/util.js";
import { RAMPS, colorScale, rampAt } from "../core/color.js";
import { count3, fmtShort, int, money, pct } from "../core/fmt.js";
import { histogram } from "../core/histogram.js";
import { rampLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { lensButton, segmented } from "../core/controls.js";
import { h4, row, section, selLine } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const RATIO_DOM = [2, 12];
const ratioColor = colorScale({ type: "seq", domain: RATIO_DOM, ramp: RAMPS.heat });
const inc = (r) => (r.level === "divisions" ? r.v.income : r.v.median_income);
const ratioOf = (r) => (fin(r.v.home_value) && inc(r) > 0 ? r.v.home_value / inc(r) : null);
const nameHtml = (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>`;

function affTable(H, body) {
  return createTable(body, { caption: "Home value to income", rank: true, maxHeight: 260,
    rows: [], search: "Search places", sort: { key: "ratio", dir: "desc" }, columns: [
      { key: "name", label: "Place", align: "l", value: (r) => r.name, html: nameHtml },
      { key: "inc", label: "Income", value: inc, text: (r) => money(inc(r)) },
      { key: "home", label: "Home", value: (r) => r.v.home_value,
        text: (r) => money(r.v.home_value) },
      { key: "ratio", label: "Ratio", value: ratioOf, html: (r) => (fin(ratioOf(r))
        ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>`
          + `×${ratioOf(r).toFixed(1)}` : "–") }],
    onHover: (r) => {
      H.link.hover(r ? rowsHighlight(H.lv(), [r]) : null);
      H.scatter.setHot(r ? r.key : null);
    },
    onClick: (r) => H.lv().focus(r) });
}

function drawAfford(H) {
  H.clearSel();
  const rows = H.lv().rows.filter((r) => fin(ratioOf(r)));
  H.scatter.update({ points: rows.map((r) => ({ key: r.key, x: inc(r), y: r.v.home_value,
    s: r.v.population, c: ratioOf(r), label: r.name, sub: r.sub, row: r })),
  labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key) });
  H.table.setRows(rows);
}

export function afford(H) {
  const body = section(H.el, { title: "What a home costs", note: "Median dwelling value "
    + "against median household income (2021 Census; values as owners estimate them). The "
    + "dashed lines mark 3, 5 and 8 years of income. Drag a rectangle to select places." });
  const ctl = row(body);
  H.level = "divisions";
  H.lv = () => H.data.levels[H.level];
  segmented(ctl, { label: "Places", value: H.level, options: [{ value: "divisions",
    label: "Census divisions" }, { value: "cities", label: "Cities" }], onChange: (v) => {
    H.level = v;
    drawAfford(H);
  } });
  for (const [id, label] of [["income", "Income lens"], ["home", "Home value lens"]]) {
    const b = lensButton(H.app, id, label);
    if (b) {
      ctl.appendChild(b);
    }
  }
  H.scatter = affScatter(H, body);
  body.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: RATIO_DOM,
    fmt: (v) => `×${v}`, label: "Home value ÷ income" }));
  H.line = selLine(body, () => H.clearSel());
  H.clearSel = () => {
    const had = !!H.scatter.selected;
    H.scatter.setSelected(null);
    H.table?.setSelected(null);
    H.link.base(null);
    H.line.set("");
    return had;
  };
  body.insertAdjacentHTML("beforeend", h4("Affordability table"));
  H.table = affTable(H, body);
  drawAfford(H);
}

function affScatter(H, body) {
  return createScatter(body, { height: 310, points: [],
    x: { label: "Median household income", fmt: money, log: true },
    y: { label: "Median dwelling value", fmt: money, log: true },
    size: { label: "Population", fmt: count3, max: 14, min: 1.4 },
    refLines: [{ k: 3, label: "3×" }, { k: 5, label: "5×" }, { k: 8, label: "8×" }],
    color: (c) => ratioColor(c), colorLabel: "Home ÷ income",
    colorFmt: (v) => `×${(+v).toFixed(1)}`,
    onHover: (p) => {
      H.link.hover(p ? rowsHighlight(H.lv(), [p.row]) : null);
      H.table.setHot(p ? p.key : null, false);
    },
    onClick: (p) => H.lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? H.lv().rows.filter((r) => set.has(r.key)) : [];
      H.link.base(sel.length ? rowsHighlight(H.lv(), sel, { dim: true }) : null,
        { frame: sel.length > 1 });
      H.table.setSelected(set);
      H.line.set(sel.length ? `<b>${int(sel.length)}</b> places · `
        + `${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))} people` : "");
    } });
}

export function lowIncome(H) {
  const dv = H.data.levels.divisions;
  const body = section(H.el, { title: "Low income", note: "Census divisions by the share of "
    + "people in low income on the after-tax low-income measure (LIM-AT), income year 2020. "
    + "Hover a bar to outline those divisions; the table lists them all." });
  const b = lensButton(H.app, "low_income", "Low income lens");
  if (b) {
    row(body).appendChild(b);
  }
  // Canada's own published rate (Census Profile), not a mean of the divisions
  const ca = H.app.data.nation.nation.low_income;
  H.hist = histogram(body, { values: dv.rows.map((r) => ({ key: r.key, v: r.v.low_income })),
    bins: 30, domain: [0, 0.4], height: 120, fmt: (v) => fmtShort("pct", v),
    unitLabel: "divisions", label: "Census divisions by low-income share",
    colorOf: rampAt(RAMPS.heat), markers: fin(ca) ? [{ v: ca, label: "Canada" }] : [],
    onHover: (bin) => H.link.hover(bin ? rowsHighlight(dv, bin.keys.map((k) => dv.byKey.get(k)),
      { dim: true }) : null) });
  if (fin(ca)) {
    body.insertAdjacentHTML("beforeend", `<p class="csl-note">Canada: <b>${pct(ca)}</b> `
      + "(Census Profile, 2021)</p>");
  }
  createTable(body, { caption: "Low income by division", rank: true, maxHeight: 240,
    search: "Search divisions", rows: dv.rows, sort: { key: "low", dir: "desc" }, columns: [
      { key: "name", label: "Division", align: "l", value: (r) => r.name, html: nameHtml },
      { key: "pop", label: "People", value: (r) => r.v.population,
        text: (r) => count3(r.v.population) },
      { key: "low", label: "Low income", value: (r) => r.v.low_income,
        text: (r) => pct(r.v.low_income),
        bar: { max: 0.5, color: "rgba(232,119,74,.4)" } },
      { key: "inc", label: "Income", value: (r) => r.v.income, text: (r) => money(r.v.income) }],
    onHover: (r) => H.link.hover(r ? rowsHighlight(dv, [r]) : null),
    onClick: (r) => dv.focus(r) });
}

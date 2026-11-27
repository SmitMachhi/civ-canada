// Economy: who specialises in what (location quotients of the census labour force by industry)
// and growth against output (CMAs, the only cities with a GDP).
import { esc, fin, ratio, robustDomain } from "../core/util.js";
import { RAMPS, colorScale } from "../core/color.js";
import { count3, dollars, fmtShort, money, pct, signedPct } from "../core/fmt.js";
import { rampLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { selectBox } from "../core/controls.js";
import { row, section, selLine } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";
import { CITY_MIN } from "./economyCities.js";

/** Share of the labour force with an industry (2021 Census, where they live) in industry k. */
const shareOf = (o, k) => {
  const tot = Object.values(o.jobs || {}).reduce((a, v) => a + (fin(v) ? v : 0), 0);
  return ratio(o.jobs?.[k], tot);
};

function specColumns(E, maxLq) {
  const k = E.industry, lq = E.lq;
  return [
    { key: "name", label: "City", align: "l", value: (r) => r.name,
      html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
    { key: "share", label: "Share", value: (r) => shareOf(r.ref, k),
      text: (r) => pct(shareOf(r.ref, k)) },
    { key: "lq", label: "LQ", value: (r) => lq(r), text: (r) => (fin(lq(r))
      ? `×${lq(r).toFixed(2)}` : "–"), bar: { max: maxLq, color: "rgba(74,134,214,.45)" } },
    { key: "workers", label: "Workers", value: (r) => r.ref.jobs?.[k],
      text: (r) => count3(r.ref.jobs?.[k]) },
  ];
}

function setIndustry(E, k) {
  E.industry = k;
  E.indSel.set(k);
  const list = E.big.filter((r) => fin(E.lq(r))).sort((a, b) => E.lq(b) - E.lq(a));
  E.specTop = list.slice(0, 15);
  const maxLq = Math.max(1, ...list.slice(0, 40).map((r) => E.lq(r)));
  E.specTable.setColumns(specColumns(E, maxLq), { key: "lq", dir: "desc" });
  E.specTable.setRows(list);
  const ca = shareOf(E.nat, k);
  E.specInfo.innerHTML = `Canada: <b>${pct(ca)}</b> of the labour force with an industry `
    + `(${count3(E.nat.jobs?.[k])} people) is in ${esc(E.nation.industries[k].toLowerCase())}.`;
  if (!E.scatter.selected) E.link.base(specHighlight(E));
  drawScatter(E);
}

const specHighlight = (E) => (E.specTop.length
  ? rowsHighlight(E.cities, E.specTop, { ringMax: 15 }) : null);

function colorSpec(E, list, cv) {
  if (E.colorBy === "none") return null;
  const dom = robustDomain(list.map(cv), 0.03, E.colorBy === "lq") || [0, 1];
  if (E.colorBy === "lq") {
    return { type: "seq", domain: [Math.max(0.2, dom[0]), Math.max(1.5, dom[1])], log: true,
      ramp: RAMPS.seq, fmt: (v) => `×${(+v).toFixed(2)}`, label: "LQ" };
  }
  const un = E.colorBy === "unemployment";
  return { type: "seq", domain: dom, ramp: un ? RAMPS.heat : RAMPS.gold, fmt: un ? pct : dollars,
    label: un ? "Unemployment" : "Median household income" };
}

function drawScatter(E) {
  const list = E.cities.rows.filter((r) => fin(r.v.gdp_pc) && fin(r.v.growth));
  const cv = (r) => (E.colorBy === "lq" ? E.lq(r) : E.colorBy === "none" ? null : r.v[E.colorBy]);
  const spec = colorSpec(E, list, cv);
  const cs = spec ? colorScale(spec) : null;
  const labels = [...list].sort((a, b) => b.v.population - a.v.population).slice(0, 8)
    .map((r) => r.key);
  E.scatter.update({ points: list.map((r) => ({ key: r.key, x: r.v.gdp_pc, y: r.v.growth,
    s: r.v.population, c: cv(r), label: r.name, sub: r.sub, row: r })), labels,
  color: cs ? (c) => cs(c) : null, colorLabel: spec?.label || null, colorFmt: spec?.fmt });
  E.legendEl.innerHTML = spec ? rampLegend({ ramp: spec.ramp, domain: spec.domain,
    fmt: spec.fmt, log: spec.log, label: spec.label }) : "";
}

function scatterSection(E) {
  const body = section(E.el, { title: "Growth against output", note: "Each dot is a census "
    + "metropolitan area: GDP per person across, population growth 2016 to 2021 up, size = "
    + "population. Drag a rectangle to select CMAs and outline them on the map." });
  selectBox(row(body), { label: "Colour", value: E.colorBy, options: [
    { value: "lq", label: "Specialisation (chosen industry)" },
    { value: "unemployment", label: "Unemployment" },
    { value: "median_income", label: "Income" }, { value: "none", label: "None" }],
  onChange: (v) => {
    E.colorBy = v;
    drawScatter(E);
  } });
  E.scatter = createScatter(body, { points: [], height: 300,
    x: { label: "GDP per person", fmt: money, log: true },
    y: { label: "Population growth", fmt: (v) => fmtShort("signed", v) },
    size: { label: "Population", fmt: count3, max: 15, min: 2 },
    refY: [{ v: E.nat.growth ?? 0, label: `Canada ${signedPct(E.nat.growth)}` }],
    onHover: (p) => {
      E.link.hover(p ? rowsHighlight(E.cities, [p.row]) : null);
      E.circles?.setHot(p ? p.key : null);
    },
    onClick: (p) => E.app.selectCity(p.row.ref),
    onBrush: (set) => brushed(E, set) });
  E.legendEl = el("div");
  body.appendChild(E.legendEl);
  E.brushLine = selLine(body, () => E.clearBrush());
}

function brushed(E, set) {
  const sel = set ? E.cities.rows.filter((r) => set.has(r.key)) : [];
  E.link.base(sel.length ? rowsHighlight(E.cities, sel, { dim: true }) : specHighlight(E),
    { frame: sel.length > 1 });
  E.circles?.setSelected(set);
  const pop = sel.reduce((a, r) => a + (r.v.population || 0), 0);
  const gdp = sel.reduce((a, r) => a + (r.v.gdp || 0), 0);
  E.brushLine.set(sel.length ? `<b>${sel.length}</b> CMAs · ${count3(pop)} people · `
    + `${money(gdp)} GDP (${pct(gdp / E.nat.gdp)} of Canada)` : "");
}

export function specialisation(E) {
  const k0 = "manufacturing", industries = E.nation.industries;
  E.specBody = section(E.el, { title: "Who specialises in what", note: "Location quotient: a "
    + "city's share of its labour force in the industry ÷ Canada's share (2021 Census, by "
    + `where people live). ×2 is twice as concentrated as Canada. Cities of ${count3(CITY_MIN)}+ `
    + "people; the 15 most specialised are outlined on the map." });
  E.big = E.cities.rows.filter((r) => (r.v.population || 0) >= CITY_MIN);
  E.lq = (r) => ratio(shareOf(r.ref, E.industry), shareOf(E.nat, E.industry));
  E.indSel = selectBox(E.specBody, { label: "Industry", value: k0, onChange: (v) =>
    setIndustry(E, v), options: Object.entries(industries).map(([value, label]) =>
    ({ value, label })) });
  E.specInfo = el("p", "csl-note");
  E.specBody.appendChild(E.specInfo);
  E.specTable = createTable(E.specBody, { caption: "Most specialised cities", rank: true,
    maxHeight: 260, rows: [], columns: [], sort: { key: "lq", dir: "desc" },
    onHover: (r) => E.link.hover(r ? rowsHighlight(E.cities, [r]) : null),
    onClick: (r) => E.app.selectCity(r.ref) });
  E.colorBy = "lq";
  scatterSection(E);
  E.setIndustry = (k) => setIndustry(E, k);
  E.clearBrush = () => {
    if (!E.scatter.selected) return false;
    E.scatter.setSelected(null);
    brushed(E, null);
    return true;
  };
  setIndustry(E, E.params.industry && industries[E.params.industry] ? E.params.industry : k0);
}

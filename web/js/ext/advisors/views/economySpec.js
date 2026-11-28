// Economy: who specialises in what (location quotients of the census labour force by industry)
// and growth against output (every city with a GDP; estimated ones are rings).
import { esc, fin, labourForce, ratio, robustDomain } from "../core/util.js";
import { estMark } from "../../../ui/estimate.js";
import { RAMPS, colorScale } from "../core/color.js";
import { count3, dollars, fmtShort, money, pct, signedPct } from "../core/fmt.js";
import { rampLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { segmented, selectBox } from "../core/controls.js";
import { row, section, selLine } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";
import { CITY_MIN } from "./economyCities.js";

// The scatter's "big CMAs" cut (upstream's 250K+). The 41 CMAs with GDP run from 101K to 6.2M
// people; 250K falls in a gap of that list (Saskatoon 317K, Regina 249K), so it keeps the 17
// largest CMAs and no CMA sits just under the line.

/** Share of the labour force with an industry (2021 Census, where they live) in industry k. */
const shareOf = (o, k) => ratio(o.jobs?.[k], labourForce(o));

function specColumns(E, maxLq) {
  const k = E.industry, lq = E.lq;
  return [
    { key: "name", label: "City", align: "l", value: (r) => r.name,
      html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
    { key: "share", label: "Share", value: (r) => shareOf(r.ref, k),
      text: (r) => pct(shareOf(r.ref, k)) },
    { key: "lq", label: "LQ", value: (r) => lq(r), text: (r) => (fin(lq(r))
      ? `×${lq(r).toFixed(2)}` : "–"), bar: { max: maxLq, color: "rgba(74,134,214,.45)" } },
    { key: "workers", label: "Labour force", value: (r) => r.ref.jobs?.[k],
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
  E.indBars?.setSelected(E.nation.gdp_industries.find((i) => i.sector === k)?.code ?? null);
  refreshBase(E);
  drawScatter(E);
}

const specHighlight = (E) => (E.specTop.length
  ? rowsHighlight(E.cities, E.specTop, { ringMax: 15 }) : null);

/** The map's standing outline: the brushed cities, else the "For" province, else the top 15. */
function refreshBase(E) {
  const sel = E.brushSel || [];
  if (sel.length) {
    E.link.base(rowsHighlight(E.cities, sel, { dim: true }), { frame: sel.length > 1 });
  } else if (E.forProvince != null) {
    E.link.base({ provinces: new Set([E.forProvince]), dimOthers: true });
  } else {
    E.link.base(specHighlight(E));
  }
}

function colorSpec(E, list, cv) {
  if (E.colorBy === "none") {
    return null;
  }
  const dom = robustDomain(list.map(cv), 0.03, E.colorBy === "lq") || [0, 1];
  if (E.colorBy === "lq") {
    return { type: "seq", domain: [Math.max(0.2, dom[0]), Math.max(1.5, dom[1])], log: true,
      ramp: RAMPS.seq, fmt: (v) => `×${(+v).toFixed(2)}`, label: "LQ" };
  }
  const un = E.colorBy === "unemployment";
  return { type: "seq", domain: dom, ramp: un ? RAMPS.heat : RAMPS.gold, fmt: un ? pct : dollars,
    label: un ? "Unemployment" : "Median household income" };
}

/** The value a city is coloured by: its location quotient, none, or the chosen field. */
function colorValue(E, r) {
  if (E.colorBy === "lq") {
    return E.lq(r);
  }
  if (E.colorBy === "none") {
    return null;
  }
  return r.v[E.colorBy];
}

function drawScatter(E) {
  const list = E.cities.rows.filter((r) => fin(r.v.gdp_pc) && fin(r.v.growth)
    && (E.scatterAll || r.v.population >= E.nation.economy_scatter.min_population));
  const cv = (r) => colorValue(E, r);
  const spec = colorSpec(E, list, cv);
  const cs = spec ? colorScale(spec) : null;
  const labels = [...list].sort((a, b) => b.v.population - a.v.population).slice(0, 8)
    .map((r) => r.key);
  E.scatter.update({ points: list.map((r) => ({ key: r.key, x: r.v.gdp_pc, y: r.v.growth,
    s: r.v.population, c: cv(r), label: r.name, sub: r.sub, row: r, hollow: !!r.est })), labels,
  color: cs ? (c) => cs(c) : null, colorLabel: spec?.label || null, colorFmt: spec?.fmt });
  E.legendEl.innerHTML = spec ? rampLegend({ ramp: spec.ramp, domain: spec.domain,
    fmt: spec.fmt, log: spec.log, label: spec.label }) : "";
  const estIds = list.find((r) => r.est?.gdp)?.est.gdp;
  if (E.ringKey) {
    E.ringKey.innerHTML = estIds ? `Rings: estimated GDP ${estMark(estIds)}` : "";
  }
}

function scatterSection(E) {
  const body = section(E.el, { title: "Growth against output", note: "Each dot is a city: "
    + "GDP per person across, population growth 2016 to 2021 up, size = population. Drag a "
    + "rectangle to select cities and outline them on the map. "
    + esc(E.nation.rules.economy_scatter) });
  const ctl = row(body);
  E.scatterAll = false;
  segmented(ctl, { label: "CMAs", value: "big", options: [
    { value: "big", label: `${count3(E.nation.economy_scatter.min_population)}+` },
    { value: "all", label: "All" }],
  onChange: (v) => {
    E.scatterAll = v === "all";
    drawScatter(E);
  } });
  selectBox(ctl, { label: "Colour", value: E.colorBy, options: [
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
      E.table?.setHot(p ? p.key : null, false);
    },
    onClick: (p) => E.app.selectCity(p.row.ref),
    onBrush: (set) => brushed(E, set) });
  E.legendEl = el("div");
  E.ringKey = el("p", "csl-note");
  body.append(E.legendEl, E.ringKey);
  E.brushLine = selLine(body, () => E.clearBrush());
}

function brushed(E, set) {
  const sel = set ? E.cities.rows.filter((r) => set.has(r.key)) : [];
  E.brushSel = sel;
  refreshBase(E);
  E.circles?.setSelected(set);
  const pop = sel.reduce((a, r) => a + (r.v.population || 0), 0);
  const gdp = sel.reduce((a, r) => a + (r.v.gdp || 0), 0);
  const estRow = sel.find((r) => r.est);
  const mark = estRow ? estMark(estRow.est.gdp, 11) : "";
  E.brushLine.set(sel.length ? `<b>${sel.length}</b> cities · ${count3(pop)} people · `
    + `${money(gdp)} GDP${mark} (${pct(gdp / E.nat.gdp)}${mark} of Canada)` : "");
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
    onHover: (r) => {
      E.link.hover(r ? rowsHighlight(E.cities, [r]) : null);
      E.scatter.setHot(r ? r.key : null);
      E.circles?.setHot(r ? r.key : null);
    },
    onClick: (r) => E.app.selectCity(r.ref) });
  E.colorBy = "lq";
  scatterSection(E);
  E.setIndustry = (k) => setIndustry(E, k);
  E.refreshBase = () => refreshBase(E);
  E.clearBrush = () => {
    if (!E.scatter.selected) {
      return false;
    }
    E.scatter.setSelected(null);
    brushed(E, null);
    return true;
  };
  setIndustry(E, E.params.industry && industries[E.params.industry] ? E.params.industry : k0);
}

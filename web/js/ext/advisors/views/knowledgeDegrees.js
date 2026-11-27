// Knowledge: degrees against income, for census divisions or cities (2021 Census).
import { robustDomain, topBy } from "../core/util.js";
import { RAMPS, colorScale } from "../core/color.js";
import { count3, fmtShort, int, money, pct } from "../core/fmt.js";
import { rampLegend } from "../core/legends.js";
import { createScatter } from "../core/scatter.js";
import { segmented } from "../core/controls.js";
import { row, section, selLine } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";

// Cities: the citizens.json share (bachelor's or higher, adults 25+); divisions: the lens column.
const degOf = (r) => (r.level === "divisions" ? r.v.bachelors : r.v.cz_degree);
const incOf = (r) => (r.level === "divisions" ? r.v.income : r.v.median_income);

function draw(K) {
  K.clearSel();
  const rows = K.lv().rows;
  const div = K.level === "divisions";
  K.scatter.update({ points: rows.map((r) => ({ key: r.key, x: degOf(r), y: incOf(r),
    s: r.v.population, c: div ? r.v.low_income : null, label: r.name, sub: r.sub, row: r })),
  labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
  color: div ? (c) => K.lowColor(c) : null, colorLabel: div ? "Low income" : null });
  K.legend.hidden = !div;
}

export function degreeScatter(K) {
  const body = section(K.el, { title: "Degrees and income", note: "Share of adults 25+ with a "
    + "bachelor's degree or higher against median household income (2020); for divisions the "
    + "colour is the low-income share (LIM-AT). Drag to select; hover the map to find a place." });
  K.level = "divisions";
  K.lv = () => K.data.levels[K.level];
  segmented(row(body), { label: "Places", value: K.level, options: [{ value: "divisions",
    label: "Census divisions" }, { value: "cities", label: "Cities" }], onChange: (v) => {
    K.level = v;
    draw(K);
  } });
  const dom = robustDomain(K.data.levels.divisions.rows.map((r) => r.v.low_income)) || [0, 0.3];
  K.lowColor = colorScale({ type: "seq", domain: dom, ramp: RAMPS.heat });
  K.scatter = createScatter(body, { height: 300, points: [],
    x: { label: "Adults with a degree", fmt: (v) => fmtShort("pct", v) },
    y: { label: "Median household income", fmt: money, log: true },
    size: { label: "Population", fmt: count3, max: 14, min: 1.4 }, colorFmt: pct,
    onHover: (p) => K.link.hover(p ? rowsHighlight(K.lv(), [p.row]) : null),
    onClick: (p) => K.lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? K.lv().rows.filter((r) => set.has(r.key)) : [];
      K.link.base(sel.length ? rowsHighlight(K.lv(), sel, { dim: true }) : null,
        { frame: sel.length > 1 });
      K.line.set(sel.length ? `<b>${int(sel.length)}</b> places · `
        + `${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))} people` : "");
    } });
  K.legend = el("div", "", rampLegend({ ramp: RAMPS.heat, domain: dom, fmt: (v) =>
    fmtShort("pct", v), label: "Low income (LIM-AT)" }));
  body.appendChild(K.legend);
  K.line = selLine(body, () => K.clearSel());
  K.clearSel = () => {
    const had = !!K.scatter.selected;
    K.scatter.setSelected(null);
    K.link.base(null);
    K.line.set("");
    return had;
  };
  draw(K);
  return K.scatter;
}

// People: census divisions by density (histogram) and by age and immigration (scatter).
import { esc, fin, medianOf, robustDomain, topBy } from "../core/util.js";
import { RAMPS, colorScale, rampAt } from "../core/color.js";
import { count3, fmtShort, fmtValue, int, pct } from "../core/fmt.js";
import { histogram } from "../core/histogram.js";
import { rampLegend } from "../core/legends.js";
import { createScatter } from "../core/scatter.js";
import { segmented } from "../core/controls.js";
import { row, section, selLine } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";

const popOf = (rows) => rows.reduce((a, r) => a + (r.v.population || 0), 0);

function drawHist(P, host, line) {
  const dv = P.data.levels.divisions;
  host.innerHTML = "";
  const land = dv.rows.reduce((a, r) => a + (r.v.land_km2 || 0), 0);
  P.hist = histogram(host, {
    values: dv.rows.map((r) => ({ key: r.key, v: r.v.density, w: r.v.population })),
    log: true, bins: 30, domain: [0.005, 5000], weighted: P.weighted, height: 130,
    fmt: (v) => fmtShort("float", v), unitLabel: "divisions",
    weightFmt: (w) => `${count3(w)} people`, label: "Census divisions by population density",
    colorOf: rampAt(RAMPS.heat), markers: [{ v: popOf(dv.rows) / land, label: "Canada" }],
    onHover: (bin) => P.link.hover(bin ? rowsHighlight(dv, bin.keys.map((k) => dv.byKey.get(k)),
      { dim: true }) : null),
    onClick: (bin) => {
      P.pinned = P.pinned === bin.i ? null : bin.i;
      const rows = P.pinned != null ? bin.keys.map((k) => dv.byKey.get(k)) : [];
      P.link.base(rows.length ? rowsHighlight(dv, rows, { dim: true }) : null,
        { frame: rows.length > 1 });
      line.set(rows.length ? `<b>${int(rows.length)}</b> divisions of `
        + `${fmtShort("float", bin.x0)}–${fmtShort("float", bin.x1)} people/km² · `
        + `${count3(popOf(rows))} people` : "");
    },
  });
}

export function densityHistogram(P) {
  const body = section(P.el, { title: "How crowded", note: "Census divisions by residents per "
    + "km² (log scale). Switch to <i>people</i> to weight each division by its population: most "
    + "Canadians live in the dense tail. Hover a bar to see those divisions; click to keep them "
    + "outlined." });
  P.weighted = false;
  const host = el("div");
  const ctl = row(body);
  body.appendChild(host);
  const line = selLine(body, () => {
    P.pinned = null;
    P.link.base(null);
    line.set("");
  });
  P.densityLine = line;
  segmented(ctl, { label: "Count", value: "divisions", options: [{ value: "divisions",
    label: "Divisions" }, { value: "people", label: "People" }], onChange: (v) => {
    P.weighted = v === "people";
    drawHist(P, host, line);
  } });
  const b = el("button", "csl-mini", "Colour the map by density");
  b.type = "button";
  b.addEventListener("click", () => P.picker.set("density"));
  ctl.appendChild(b);
  drawHist(P, host, line);
  return { setHot: (i) => P.hist.setHot(i), binOf: (v) => P.hist.binOf(v) };
}

function selSummary(P, sel) {
  const top = [...sel].sort((a, b) => (b.v.population || 0) - (a.v.population || 0)).slice(0, 5);
  return `<b>${int(sel.length)}</b> divisions · ${count3(popOf(sel))} people `
    + `(${pct(popOf(sel) / P.nat.population)} of Canada)<br><span class="sub">Largest: `
    + `${top.map((r) => `${esc(r.name)}, ${esc(r.sub)}`).join(" · ")}</span>`;
}

// Buttons that colour the map by median age or by immigrants.
function colourButtons(P, body) {
  const ctl = row(body);
  ctl.innerHTML = `<span class="csl-note">Colour the map by</span><button type="button"
    class="csl-mini" data-map="age">median age</button><button type="button" class="csl-mini"
    data-map="immigrants">immigrants</button>`;
  ctl.addEventListener("click", (e) => {
    const v = e.target.closest("[data-map]")?.dataset.map;
    if (v) {
      P.picker.set(v);
    }
  });
}

export function ageScatter(P) {
  const dv = P.data.levels.divisions;
  const body = section(P.el, { title: "Age and immigration", note: "Each dot is a census "
    + "division: median age across, share of immigrants up, size = population, colour = "
    + "density. Drag a rectangle to select divisions; they light up on the map." });
  colourButtons(P, body);
  const dDom = robustDomain(dv.rows.map((r) => r.v.density), 0.02, true) || [0.1, 2000];
  const dColor = colorScale({ type: "seq", domain: dDom, log: true, ramp: RAMPS.heat });
  const mid = medianOf(dv.rows, "median_age");
  let line = null;
  const scatter = createScatter(body, { height: 310,
    points: dv.rows.map((r) => ({ key: r.key, x: r.v.median_age, y: r.v.immigrants,
      s: r.v.population, c: r.v.density, label: r.name, sub: r.sub, row: r })),
    x: { label: "Median age", fmt: (v) => String(+v.toFixed(0)) },
    y: { label: "Immigrants", fmt: (v) => fmtShort("pct", v) },
    size: { label: "Population", fmt: count3, max: 14, min: 1.4 },
    color: (c) => dColor(c), colorLabel: "Density", colorFmt: (v) => `${fmtValue("float", v)} /km²`,
    labels: topBy(dv.rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    refX: fin(mid) ? [{ v: mid, label: "median division" }] : [],
    onHover: (p) => P.link.hover(p ? rowsHighlight(dv, [p.row]) : null),
    onClick: (p) => dv.focus(p.row),
    onBrush: (set) => {
      const sel = set ? dv.rows.filter((r) => set.has(r.key)) : [];
      P.link.base(sel.length ? rowsHighlight(dv, sel, { dim: true }) : null,
        { frame: sel.length > 1 });
      line.set(sel.length ? selSummary(P, sel) : "");
    } });
  body.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: dDom, log: true,
    fmt: (v) => fmtShort("float", v), label: "People per km²" }));
  line = selLine(body, () => P.clearAll());
  P.clearAll = () => {
    if (!scatter.selected && P.pinned == null) {
      return false;
    }
    scatter.setSelected(null);
    P.pinned = null;
    P.link.base(null);
    line.set("");
    P.densityLine.set("");
    return true;
  };
  return scatter;
}

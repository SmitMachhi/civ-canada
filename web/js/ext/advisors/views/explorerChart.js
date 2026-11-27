// Explorer: the scatter plot of any two columns of the chosen level, sized and coloured by two
// more. Only rows that pass the filters; those with no value on an axis are left out (and
// counted). The brush selects rows.
import { esc, fin, robustDomain } from "../core/util.js";
import { estMark } from "../../../ui/estimate.js";
import { RAMPS, colorScale } from "../core/color.js";
import { fmtShort, fmtValue, int } from "../core/fmt.js";
import { rampLegend } from "../core/legends.js";
import { createScatter } from "../core/scatter.js";
import { selectBox } from "../core/controls.js";
import { row, section } from "../core/view.js";
import { el } from "../core/dom.js";

const NONE = "";

function fieldOptions(lv, none) {
  const opts = lv.fields.filter((f) => f.format !== "text").map((f) => ({ value: f.key,
    label: f.label, group: f.group }));
  return none ? [{ value: NONE, label: "None" }, ...opts] : opts;
}

const positive = (lv, k) => lv.rows.every((r) => !fin(r.v[k]) || r.v[k] > 0);
const isLog = (lv, k) => {
  const f = lv.field(k);
  if (!["int", "cad", "money", "float", "mw", "km2"].includes(f?.format) || !positive(lv, k)) {
    return false;
  }
  const d = robustDomain(lv.rows.map((r) => r.v[k]), 0, true);
  return !!d && d[1] / d[0] > 50;
};

function axis(lv, k) {
  const f = lv.field(k);
  return { label: f.label, log: isLog(lv, k), fmt: (v) => fmtShort(f.format, v) };
}

export function draw(X) {
  const lv = X.lv(), a = X.axes;
  const has = (r) => fin(r.v[a.x]) && fin(r.v[a.y]);
  const rows = X.shown.filter(has);
  const cf = a.c ? lv.field(a.c) : null;
  const dom = cf ? robustDomain(rows.map((r) => r.v[a.c]), 0.02) : null;
  const cs = dom ? colorScale({ type: "seq", domain: dom, ramp: RAMPS.seq }) : null;
  const estKeys = [a.x, a.y, a.s, a.c].filter(Boolean);
  const hollow = (r) => !!(r.est && estKeys.some((k) => r.est[k]));
  X.scatter.update({ x: axis(lv, a.x), y: axis(lv, a.y),
    size: a.s ? { label: lv.field(a.s).label, fmt: (v) => fmtValue(lv.field(a.s).format, v),
      max: 13, min: 2 } : null,
    color: cs ? (c) => (fin(c) ? cs(c) : "#6d665a") : null, colorLabel: cf?.label || null,
    colorFmt: cf ? (v) => fmtValue(cf.format, v) : null,
    points: rows.map((r) => ({ key: r.key, x: r.v[a.x], y: r.v[a.y], s: a.s ? r.v[a.s] : null,
      c: a.c ? r.v[a.c] : null, label: r.name, sub: r.sub, row: r, hollow: hollow(r) })),
    labels: [...rows].sort((p, q) => (q.v.population || 0) - (p.v.population || 0)).slice(0, 6)
      .map((r) => r.key) });
  X.legend.innerHTML = cs ? rampLegend({ ramp: RAMPS.seq, domain: dom, label: cf.label,
    fmt: (v) => fmtShort(cf.format, v) }) : "";
  const estRow = rows.find(hollow);
  X.ringKey.innerHTML = estRow ? `Rings: estimated ${estMark(estRow.est.gdp)}` : "";
  const out = X.shown.length - rows.length;
  X.dropped.innerHTML = out ? `${int(out)} of ${int(X.shown.length)} ${esc(lv.label
    .toLowerCase())} have no data for an axis and are left out of the plot.` : "";
}

function pick(X, ctl, key, label, none) {
  return selectBox(ctl, { label, value: X.axes[key] ?? NONE, options: fieldOptions(X.lv(), none),
    onChange: (v) => {
      X.axes[key] = v || null;
      draw(X);
    } });
}

export function chart(X) {
  const body = section(X.el, { title: "Chart", note: "Any two numeric columns against each "
    + "other, with size and colour from two more. Drag a rectangle to select rows; they light "
    + "up on the map and in the table." });
  X.chartCtl = row(body);
  X.scatter = createScatter(body, { points: [], height: 320, x: {}, y: {},
    onHover: (p) => X.hover(p ? p.row : null),
    onClick: (p) => X.lv().focus(p.row),
    onBrush: (set) => X.select(set) });
  X.legend = el("div");
  X.ringKey = el("p", "csl-note");
  X.dropped = el("p", "csl-note");
  body.append(X.legend, X.ringKey, X.dropped);
}

export function chartControls(X) {
  X.chartCtl.innerHTML = "";
  pick(X, X.chartCtl, "x", "Across", false);
  pick(X, X.chartCtl, "y", "Up", false);
  pick(X, X.chartCtl, "s", "Size", true);
  pick(X, X.chartCtl, "c", "Colour", true);
  draw(X);
}

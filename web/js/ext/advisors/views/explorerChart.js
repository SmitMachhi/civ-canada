// Explorer: the scatter plot of any two columns of the chosen level, sized by a third and
// coloured by a fourth (a number or a text column). Only rows that pass the filters; those with
// no value on an axis (or none above 0 on a log axis) are left out and counted. The brush
// selects rows. Estimated columns carry the estimate mark on their axis, legend and tooltip.
import { esc, fin } from "../core/util.js";
import { estMark } from "../../../ui/estimate.js";
import { fmtShort, fmtValue, int } from "../core/fmt.js";
import { createScatter } from "../core/scatter.js";
import { selectBox } from "../core/controls.js";
import { row, section } from "../core/view.js";
import { el } from "../core/dom.js";
import { colourBy, skewed } from "./explorerColor.js";
import { fieldInfo, lensRow } from "./explorerLens.js";

const NONE = "";
const LOG_FORMATS = ["int", "cad", "money", "float", "mw", "km2"];

function fieldOptions(lv, none, text) {
  const opts = lv.fields.filter((f) => f.key !== "name" && (text || f.format !== "text"))
    .map((f) => ({ value: f.key, label: f.label, group: f.group }));
  return none ? [{ value: NONE, label: "None" }, ...opts] : opts;
}

/** The axis's log scale: the viewer's choice, else on for a skewed positive count or amount. */
const isLog = (X, a) => X.axes[`log${a}`] ?? (LOG_FORMATS.includes(X.lv().field(X.axes[a])
  ?.format) && skewed(X.lv().rows.map((r) => r.v[X.axes[a]])));

function axis(X, a) {
  const f = X.lv().field(X.axes[a]);
  return { label: f.label, log: isLog(X, a), est: f.estimate, fmt: (v) => fmtShort(f.format, v) };
}

/** A point's own estimated values (row-level est, e.g. a city's estimated GDP). */
const pointEst = (r, a) => (r.est ? { x: r.est[a.x], y: r.est[a.y], s: a.s && r.est[a.s],
  c: a.c && r.est[a.c] } : null);

/** The note on rows left out of the plot; `anyLog` adds the log-axis hint. */
function droppedNote(X, lv, out, anyLog) {
  let logHint = "";
  if (anyLog) {
    logHint = " (or none above 0 on a log axis)";
  }
  return `${int(out)} of ${int(X.shown.length)} ${esc(lv.label.toLowerCase())} have no data `
    + `for an axis${logHint} and are left out of the plot.`;
}

export function draw(X) {
  const lv = X.lv(), a = X.axes, lx = isLog(X, "x"), ly = isLog(X, "y");
  const ok = (v, log) => fin(v) && (!log || v > 0);
  const rows = X.shown.filter((r) => ok(r.v[a.x], lx) && ok(r.v[a.y], ly));
  const cf = a.c ? lv.field(a.c) : null, sf = a.s ? lv.field(a.s) : null;
  const col = colourBy(cf, rows);
  const estKeys = [a.x, a.y, a.s, a.c].filter(Boolean);
  const hollow = (r) => !!(r.est && estKeys.some((k) => r.est[k]));
  X.scatter.update({ x: axis(X, "x"), y: axis(X, "y"),
    size: sf ? { label: sf.label, fmt: (v) => fmtValue(sf.format, v), max: 13, min: 2,
      est: sf.estimate } : null,
    color: col?.color || null, colorLabel: cf?.label || null, colorFmt: col?.fmt || null,
    colorEst: cf?.estimate || null,
    points: rows.map((r) => ({ key: r.key, x: r.v[a.x], y: r.v[a.y], s: a.s ? r.v[a.s] : null,
      c: a.c ? r.v[a.c] ?? null : null, label: r.name, sub: r.sub, row: r, hollow: hollow(r),
      est: pointEst(r, a) })),
    labels: [...rows].sort((p, q) => (q.v.population || 0) - (p.v.population || 0)).slice(0, 6)
      .map((r) => r.key) });
  X.logBox.querySelector('[data-log="x"]').checked = lx;
  X.logBox.querySelector('[data-log="y"]').checked = ly;
  X.legend.innerHTML = col?.legend || "";
  const estRow = rows.find(hollow);
  X.ringKey.innerHTML = estRow ? `Rings: estimated ${estMark(estRow.est.gdp)}` : "";
  const out = X.shown.length - rows.length;
  X.dropped.innerHTML = out ? droppedNote(X, lv, out, lx || ly) : "";
  lensRow(X);
  fieldInfo(X);
}

function pick(X, ctl, key, label, none) {
  return selectBox(ctl, { label, value: X.axes[key] ?? NONE,
    options: fieldOptions(X.lv(), none, key === "c"),
    onChange: (v) => {
      X.axes[key] = v || null;
      if (key === "x" || key === "y") {
        delete X.axes[`log${key}`];
      }
      X.persist();
      draw(X);
    } });
}

function logBoxes(X) {
  const box = el("span", "csl-logs", `<label class="csl-check"><input type="checkbox"
    data-log="x"> Log across</label><label class="csl-check"><input type="checkbox"
    data-log="y"> Log up</label>`);
  box.addEventListener("change", (e) => {
    X.axes[`log${e.target.dataset.log}`] = e.target.checked;
    X.persist();
    draw(X);
  });
  return box;
}

export function chart(X) {
  const body = section(X.el, { title: "Chart", note: "Any two numeric columns against each "
    + "other, with size from a third and colour from a fourth (a number or a text column). Drag "
    + "a rectangle to select rows; they light up on the map and in the table." });
  X.chartCtl = row(body);
  X.scatter = createScatter(body, { points: [], height: 320, x: {}, y: {},
    onHover: (p) => {
      X.hover(p ? p.row : null);
      X.table.setHot(p ? p.key : null, false);
    },
    onClick: (p) => X.lv().focus(p.row),
    onBrush: (set) => X.select(set) });
  X.legend = el("div");
  X.ringKey = el("p", "csl-note");
  X.dropped = el("p", "csl-note");
  X.lensRow = el("div", "csl-row");
  X.fieldInfo = el("div", "csl-fieldinfo");
  body.append(X.legend, X.ringKey, X.dropped, X.lensRow, X.fieldInfo);
  X.on?.("lens", () => lensRow(X));
}

export function chartControls(X) {
  X.chartCtl.innerHTML = "";
  pick(X, X.chartCtl, "x", "Across", false);
  pick(X, X.chartCtl, "y", "Up", false);
  pick(X, X.chartCtl, "s", "Size", true);
  pick(X, X.chartCtl, "c", "Colour", true);
  X.logBox = logBoxes(X);
  X.chartCtl.appendChild(X.logBox);
  draw(X);
}

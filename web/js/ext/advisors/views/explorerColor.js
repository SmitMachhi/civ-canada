// Explorer: colouring the scatter by a column. A signed column (growth) is diverging around 0,
// another number sequential (log when skewed), a text column one colour per value (the 12
// commonest; the rest grey). Each comes with its legend, marked when the column is an estimate.
import { fin, robustDomain } from "../core/util.js";
import { RAMPS, colorScale } from "../core/color.js";
import { fmtShort, fmtValue } from "../core/fmt.js";
import { rampLegend, swatchLegend } from "../core/legends.js";
import { estMark } from "../../../ui/estimate.js";

const PAL = ["#e0b54c", "#4a86d6", "#3f9c82", "#c46a4f", "#9a7bc9", "#6e9a3c", "#d98a2b",
  "#5fbfbf", "#c9a0c0", "#a3a3c2", "#e8774a", "#b9b06a"];
const OTHER = "#8b8070";
const NONE = "#6d665a";

/** A positive column spanning more than 50× reads better on a log scale. */
export function skewed(vals) {
  const v = vals.filter(fin);
  if (!v.length || v.some((x) => x <= 0)) {
    return false;
  }
  const d = robustDomain(v, 0, true);
  return !!d && d[1] / d[0] > 50;
}

function categorical(f, rows) {
  const n = new Map();
  for (const r of rows) {
    n.set(r.v[f.key] ?? null, (n.get(r.v[f.key] ?? null) || 0) + 1);
  }
  const cats = [...n].filter(([k]) => k != null).sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([k]) => k);
  const m = new Map(cats.map((c, i) => [c, PAL[i]]));
  const more = n.size - (n.has(null) ? 1 : 0) > cats.length;
  const items = [...cats.map((c) => ({ label: c, color: m.get(c) })),
    ...(more ? [{ label: "others", color: OTHER }] : []),
    ...(n.has(null) ? [{ label: "no data", color: NONE }] : [])];
  return { color: (c) => (c == null ? NONE : m.get(c) || OTHER), fmt: (v) => String(v),
    legend: swatchLegend(items, f.label, estMark(f.estimate, 11)) };
}

function numeric(f, rows) {
  const vals = rows.map((r) => r.v[f.key]);
  const fmt = (v) => fmtShort(f.format, v), mark = estMark(f.estimate, 11);
  if (f.format === "signed") {
    const dom = robustDomain(vals, 0.03) || [-1, 1];
    const m = Math.max(...dom.map(Math.abs)) || 1;
    const cs = colorScale({ type: "div", domain: [-m, m], mid: 0 });
    return { color: cs, fmt: (v) => fmtValue(f.format, v), legend: rampLegend({
      ramp: RAMPS.div, domain: [-m, m], mid: 0, fmt, label: f.label, mark }) };
  }
  const log = skewed(vals);
  const dom = robustDomain(vals, 0.02, log) || [0, 1];
  const ramp = f.higher_is === "bad" ? RAMPS.heat : RAMPS.seq;
  const cs = colorScale({ type: "seq", domain: dom, ramp, log });
  return { color: cs, fmt: (v) => fmtValue(f.format, v),
    legend: rampLegend({ ramp, domain: dom, log, fmt, label: f.label, mark }) };
}

/** {color(c) → css, fmt(c), legend: html} for colouring `rows` by field f; null for no field. */
export function colourBy(f, rows) {
  if (!f) {
    return null;
  }
  return f.format === "text" ? categorical(f, rows) : numeric(f, rows);
}

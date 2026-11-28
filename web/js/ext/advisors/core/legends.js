// Chart and map legends as HTML strings: a colour ramp, swatches and circle sizes. `mark` is
// ready-made HTML after the label (an estimate mark).
import { esc } from "./util.js";

/** The middle tick value: the one given, else the geometric middle of a log domain, else none. */
function midValue(mid, log, domain) {
  if (mid != null) {
    return mid;
  }
  if (log) {
    return Math.sqrt(domain[0] * domain[1]);
  }
  return null;
}

export function rampLegend({ ramp, domain, fmt = String, label = "", log = false, mid = null,
  mark = "" }) {
  const stops = ramp.map((c, i) => `${c} ${((i / (ramp.length - 1)) * 100).toFixed(1)}%`).join(",");
  const m = midValue(mid, log, domain);
  const midTxt = m != null ? `<span class="mid">${esc(fmt(m))}</span>` : "";
  return `<div class="csl-legend ramp">${label ? `<span class="t">${esc(label)}${mark}</span>`
    : ""}
    <span class="g" style="background:linear-gradient(90deg,${stops})"></span>
    <span class="ends"><span>${esc(fmt(domain[0]))}</span>${midTxt}
    <span>${esc(fmt(domain[1]))}</span></span></div>`;
}

export function swatchLegend(items, label = "", mark = "") {
  const it = (x) => `<span class="it"><i style="background:${esc(x.color)}"></i>
    ${esc(x.label)}</span>`;
  return `<div class="csl-legend sw">${label ? `<span class="t">${esc(label)}${mark}</span>`
    : ""}
    ${items.map(it).join("")}</div>`;
}

/** Circles for values (e.g. [100, 1000, 4000]) with radius fn r(v) (px). */
export function sizeLegend(values, r, fmt = String, label = "") {
  const rs = values.map((v) => Math.max(1.5, r(v)));
  const H = Math.ceil(Math.max(...rs, 2) * 2 + 4);
  let x = 4;
  const circles = values.map((v, i) => {
    const cx = x + rs[i];
    x += rs[i] * 2 + 26;
    return `<circle cx="${cx.toFixed(1)}" cy="${(H - rs[i] - 2).toFixed(1)}"
      r="${rs[i].toFixed(1)}"/><text x="${(cx + rs[i] + 3).toFixed(1)}"
      y="${H - 3}">${esc(fmt(v))}</text>`;
  }).join("");
  return `<div class="csl-legend size">${label ? `<span class="t">${esc(label)}</span>` : ""}
    <svg width="${x + 20}" height="${H}" aria-hidden="true">${circles}</svg></div>`;
}

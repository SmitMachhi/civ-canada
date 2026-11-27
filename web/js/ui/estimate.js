// The estimate mark (docs/DATA_CONTRACTS.md "Estimates"): one small icon right after a value that
// is allocated or modelled. Hover, keyboard focus or a tap shows the game tooltip with the
// method's label, what the number is and how it was made, its inputs' publishers and vintage, all
// from estimates.json. No text label is ever printed beside the value.
import { esc } from "../format.js";
import { svgIcon } from "../icons.js";
import { hideTooltip, showTooltipAt } from "./tooltip.js";

let methods = {};
let publisher = new Map();
let open = null; // the mark whose tooltip a tap opened, so a tap elsewhere closes it

/** Set the method table (estimates.json) and the sources (sources.json); wire the tooltips once. */
export function initEstimates(doc, sources) {
  methods = doc?.methods || {};
  publisher = new Map((sources || []).map((s) => [s.id, s.publisher || s.title]));
  document.addEventListener("pointerover", (e) => {
    const m = e.target.closest?.(".est");
    if (m && e.pointerType === "mouse") showFor(m);
  });
  document.addEventListener("pointerout", (e) => {
    if (e.target.closest?.(".est") && e.pointerType === "mouse") hideTooltip();
  });
  document.addEventListener("focusin", (e) => {
    if (e.target.classList?.contains("est")) showFor(e.target);
  });
  document.addEventListener("focusout", (e) => {
    if (e.target.classList?.contains("est")) hideTooltip();
  });
  // A tap (touch or pen) shows it; the click stops here so a row or button under it stays put.
  document.addEventListener("click", (e) => {
    const m = e.target.closest?.(".est");
    if (!m) {
      if (open) hideTooltip();
      open = null;
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    showFor(m);
  }, true);
}

const list = (ids) => (Array.isArray(ids) ? ids : [ids]).filter((id) => methods[id]);

/** The tooltip's plain text: each method's label, then what it is, inputs and vintage. */
export function estText(ids) {
  return list(ids).map((id) => {
    const m = methods[id];
    const by = [...new Set(m.inputs.map((s) => publisher.get(s)).filter(Boolean))].join("; ");
    return `${m.label}. ${m.method} Sources: ${by}; ${m.vintage}.`;
  }).join(" ");
}

function tipHtml(ids) {
  return list(ids).map((id) => {
    const m = methods[id];
    const by = [...new Set(m.inputs.map((s) => publisher.get(s)).filter(Boolean))];
    return `<b>${esc(m.label)}</b><br>${esc(m.method)}<br>`
      + `<span class="muted">${esc(by.join("; "))} · ${esc(m.vintage)}</span>`;
  }).join("<br>");
}

function showFor(mark) {
  const ids = (mark.dataset.est || "").split(" ");
  const r = mark.getBoundingClientRect();
  showTooltipAt(r.left - 8, r.bottom - 10, tipHtml(ids));
  open = mark;
}

/**
 * The mark after a value: ids = one method id or a list (a lens's or field's `estimate`). Empty
 * for no ids, so estMark(lens.estimate) is safe on any lens.
 */
export function estMark(ids, size = 12) {
  const ok = ids == null ? [] : list(ids);
  if (!ok.length) return "";
  const label = ok.map((id) => methods[id].label).join("; ");
  return `<span class="est" tabindex="0" role="img" data-est="${esc(ok.join(" "))}" `
    + `aria-label="${esc(`Estimate: ${label}`)}">${svgIcon("estimate", { size })}</span>`;
}

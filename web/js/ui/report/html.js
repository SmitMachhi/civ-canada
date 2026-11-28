// Report markup: the breakdown bars, a leaderboard, the advisor buttons and the whole dropdown.
import { esc } from "../../format.js";
import { icon, glyph } from "../icon.js";

// The advisor dashboard (ext/advisors) that explores each report further; `industry` preselects
// the Economy advisor's specialisation ranking. Buttons show only when the advisors extension is
// installed.
const ADVISOR_FOR = {
  population: [{ id: "people", label: "People" }],
  gold: [{ id: "economy", label: "Economy" }],
  food: [
    { id: "land", label: "Land" },
    { id: "economy", label: "Economy (farming)", industry: "agriculture" },
  ],
  production: [
    { id: "economy", label: "Economy (manufacturing)", industry: "manufacturing" },
    { id: "energy", label: "Energy & Resources" },
  ],
  science: [{ id: "knowledge", label: "Knowledge" }],
  culture: [{ id: "economy", label: "Economy (arts)", industry: "arts" }],
  unemployment: [{ id: "prosperity", label: "Prosperity" }],
};
export const advisorApp = () => (typeof window !== "undefined"
  && window.__app?.hasMode?.("advisor") ? window.__app : null);

const defIcon = (def, size) => (def.yield ? glyph(def.yield, size)
  : icon(def.iconId, def.emoji, { size }));

function barHtml(r, max) {
  const w = max > 0 ? (Math.abs(r.value) / max) * 100 : 0;
  const ic = r.iconId || r.emoji
    ? `<span class="yr-bic" aria-hidden="true">${icon(r.iconId, r.emoji, { size: 15 })}`
      + "</span>" : "";
  const tip = [r.full || r.label, r.sub, r.text].filter(Boolean).join(" · ");
  const sub = r.sub ? ` <span class="muted">${esc(r.sub)}</span>` : "";
  return `<div class="yr-bar${r.strong ? " strong" : ""}${ic ? "" : " noic"}" title="${esc(tip)}">
            ${ic}<span class="yr-bl">${esc(r.label)}${sub}</span>
            <span class="yr-bv${r.tone ? " " + r.tone : ""}">${esc(r.text)}</span>
            <span class="yr-track"><i class="${r.tone || ""}" style="width:${w.toFixed(1)}%">`
    + "</i></span></div>";
}

export function barsHtml(bd, expanded) {
  const all = bd.groups.flatMap((g) => g.rows);
  const max = Math.max(0, ...all.map((r) => Math.abs(r.value)));
  let shown = 0;
  const limit = bd.collapseAfter && !expanded ? bd.collapseAfter : Infinity;
  const groups = bd.groups
    .map((g) => {
      const rows = g.rows
        .filter(() => shown++ < limit)
        .map((r) => barHtml(r, max))
        .join("");
      if (!rows) {
        return "";
      }
      return `${g.title ? `<h4>${esc(g.title)}</h4>` : ""}${rows}`;
    })
    .join("");
  const label = expanded ? "Show fewer" : `Show all ${all.length}`;
  const more = bd.collapseAfter && all.length > bd.collapseAfter
    ? `<button class="yr-more" data-more aria-expanded="${expanded}">${label}</button>` : "";
  return groups + more;
}

export function boardHtml(rows) {
  if (!rows?.length) {
    return `<p class="muted yr-empty">No data.</p>`;
  }
  const max = Math.max(0, ...rows.map((r) => Math.abs(r.value)));
  return `<ol class="yr-list">${rows
    .map((r) => {
      const w = max > 0 ? (Math.abs(r.value) / max) * 100 : 0;
      const tip = `Open ${r.name}${r.exact && r.exact !== r.text ? ` (${r.exact})` : ""}`;
      const sub = r.sub ? ` <span class="muted">${esc(r.sub)}</span>` : "";
      return `<li><button class="yr-row" data-kind="${r.kind}" data-ref="${esc(r.ref)}" `
        + `title="${esc(tip)}">
        <span class="yr-rk">${r.rank}</span>
        <span class="yr-nm">${esc(r.name)}${sub}</span>
        <span class="yr-v">${esc(r.text)}</span>
        <span class="yr-track"><i style="width:${w.toFixed(1)}%"></i></span></button></li>`;
    })
    .join("")}</ol>`;
}

// "Open advisor" buttons (ext/advisors): a full dashboard on the report's subject.
export function advisorButtons(key) {
  const list = advisorApp() ? ADVISOR_FOR[key] || [] : [];
  if (!list.length) {
    return "";
  }
  const one = (a) => {
    const ind = a.industry ? ` data-industry="${esc(a.industry)}"` : "";
    const name = esc(a.label.replace(/ \(.*\)$/, ""));
    return `<button class="btn yr-advisor" data-advisor="${esc(a.id)}"${ind}
      title="Open the ${name} advisor: charts, tables and the map linked together">`
      + `${icon("g-people", "👥", { size: 14 })}Open advisor: ${esc(a.label)}</button>`;
  };
  return `<div class="yr-foot yr-adv">${list.map(one).join("")}</div>`;
}

/** The Leaderboards section: area tabs, ranking modes, hint and the board. v: the view state. */
function boardsHtml(modes, v) {
  const { tab, mode, hasProvinces, hasMetros, m, hint } = v;
  const tabBtn = (id, label, has) => `<button role="tab" id="yr-tab-${id}" data-tab="${id}" `
    + `aria-controls="yr-board" aria-selected="${tab === id}" tabindex="${tab === id ? 0 : -1}" `
    + `${has ? "" : "disabled"}>${label}</button>`;
  const modeBtn = (x) => `<button data-mode="${x.id}" aria-pressed="${x.id === mode}">`
    + `${esc(x.label)}</button>`;
  const modeBtns = modes.length > 1 ? `<div class="yr-modes" role="group" aria-label="Ranking">`
    + `${modes.map(modeBtn).join("")}</div>` : "";
  return `<section class="yr-sec"><h3>Leaderboards</h3>
        <div class="yr-controls">
          <div class="yr-tabs" role="tablist" aria-label="Areas">
            ${tabBtn("provinces", "Provinces", hasProvinces)}
            ${tabBtn("metros", "CMAs", hasMetros)}
          </div>
          ${modeBtns}
        </div>
        <p class="yr-note yr-hint">${esc(hint)}</p>
        <div id="yr-board" role="tabpanel" aria-labelledby="yr-tab-${tab}">`
    + `${boardHtml(m?.[tab])}</div></section>`;
}

/** The related-lens footer. */
function lensHtml(lens) {
  const vintage = lens.vintage ? ` (${esc(lens.vintage)})` : "";
  return `<div class="yr-foot"><p class="yr-note yr-lens-note">Related measure, not this total: `
    + `${esc(lens.unit || lens.name)}${vintage}.</p>
        <button class="btn yr-lens" data-lens="${esc(lens.id)}">`
    + `${icon("layers", "🗺️", { size: 14 })}Related map: ${esc(lens.name)} lens</button></div>`;
}

/** The whole dropdown for a report; v: {tab, mode, expanded, hasProvinces, hasMetros, m, hint}. */
export function reportHtml(rep, v) {
  const def = rep.def, modes = rep.boards.modes;
  const close = icon("close", "✕", { size: 12 });
  const ctx = rep.context.length
    ? `<ul class="yr-ctx">${rep.context.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : "";
  const bd = rep.breakdown;
  return `
      <div class="yr-head">
        <span class="yr-ic" style="color:${esc(def.color)}">${defIcon(def, 26)}</span>
        <div class="yr-titles"><div class="yr-kind">National report</div>`
    + `<h2 id="yr-title">${esc(def.name)}</h2></div>
        <button class="icon-btn yr-close" aria-label="Close report (Esc)" title="Close (Esc)">`
    + `${close}</button>
      </div>
      <div class="yr-total"><b style="color:${esc(def.color)}">${esc(rep.totalText)}</b>
        ${ctx}</div>
      ${rep.definition ? `<p class="yr-def">${esc(rep.definition)}</p>` : ""}
      ${rep.source ? `<div class="yr-src">Source: ${esc(rep.source)}</div>` : ""}
      ${bd ? `<section class="yr-sec"><h3>${esc(bd.title)}</h3>
        ${bd.note ? `<p class="yr-note">${esc(bd.note)}</p>` : ""}
        <div class="yr-bars">${barsHtml(bd, v.expanded)}</div></section>` : ""}
      ${modes.length ? boardsHtml(modes, v) : ""}
      ${rep.lens ? lensHtml(rep.lens) : ""}
      ${advisorButtons(rep.key)}`;
}

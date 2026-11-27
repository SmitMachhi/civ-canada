// The province panel's resource and research sections: provinces.json `minerals` (value of mineral
// shipments), `crude_oil` (CER) and `research` (university sponsored research revenue). Province
// figures only; a province or territory with no rows shows no section, never a zero.
import { esc, money } from "../format.js";

const STATUS = { x: "withheld", "..": "not available", "...": "not applicable",
  F: "too unreliable" };
const cad = (v, st) => (v == null ? `<span class="muted">${STATUS[st] || "no figure"}</span>`
  : `<b>${money(v)}</b>`);
const row = (label, html) => `<div class="stat-row"><span>${esc(label)}</span><span>${html}</span>`
  + "</div>";
const bpd = (v) => (v == null ? "–" : `${Math.round(v).toLocaleString("en-CA")} b/d`);

export function mineralSection(m) {
  if (!m) return null;
  const when = `${esc(m.year)}${m.preliminary ? ", preliminary" : ""}`;
  const head = m.total_cad == null ? `total ${STATUS[m.total_status] || "withheld"}`
    : money(m.total_cad);
  const groups = m.groups.map((g) => row(g.name, cad(g.value_cad, g.status))).join("");
  const top = m.top.map((t) => row(t.name, cad(t.value_cad, t.status))).join("");
  const rest = (m.unpublished || []).map((u) => row(`${u.name}: ${u.label}`,
    cad(u.value_cad))).join("");
  const na = `${m.not_available} ${m.withheld ? "" : "commodities "}not available`;
  const counts = [m.withheld && `${m.withheld} commodities withheld`, m.not_available && na]
    .filter(Boolean).join(", ");
  const held = counts ? `<p class="muted">${esc(counts)}.</p>` : "";
  const list = top || rest ? `<p class="muted">${esc(m.top_caption)}</p>${top}${rest}` : "";
  return {
    title: `Mineral shipments · ${head} (${when})`,
    html: `${groups}${list}${held}<p class="muted">${esc(m.note)}</p>`,
  };
}

export function oilSection(o) {
  if (!o) return null;
  const rows = Object.entries(o.by_type).map(([t, v]) => row(t, `<b>${bpd(v)}</b>`)).join("");
  return {
    title: `Crude oil · ${bpd(o.total_bpd)} (${esc(o.year)})`,
    html: `${rows}<p class="muted">${esc(o.note)}</p>`,
  };
}

export function researchSection(r, name) {
  if (!r) {
    return { title: "University research",
      html: `<p class="muted">The table has no university in ${esc(name)}.</p>` };
  }
  return {
    title: `University research · ${r.value_cad == null ? "withheld" : money(r.value_cad)} `
      + `(${esc(r.year)})`,
    html: `<p class="muted">${esc(r.note)}</p>`,
  };
}

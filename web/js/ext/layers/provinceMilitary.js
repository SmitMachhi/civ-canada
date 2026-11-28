// The province panel's Defence section from military.json: serving members (census, by
// residence), National Defence civilians (by place of work), value added of Defence services
// (not spending) and the Defence properties filed in the province or territory.
import { esc, int, pct } from "../../format.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const row = (label, value, note = "") => `<div class="stat-row"><span>${label}</span>`
  + `<span><b>${value}</b>${note ? ` ${muted(note)}` : ""}</span></div>`;

function money(n) {
  if (n == null) {
    return "–";
  }
  return n >= 1e9 ? `$${(n / 1e9).toFixed(2)} billion` : `$${(n / 1e6).toFixed(1)} million`;
}

export function militarySection(doc, pruid) {
  const p = doc.provinces?.[pruid];
  if (!p) {
    return null;
  }
  const nat = doc.national || {};
  const ncr = pruid === "35" || pruid === "24";
  let civ = row("National Defence civilians", "no figure", "the file has no row here");
  if (p.civilians != null) {
    let ncrNote = "";
    if (ncr) {
      ncrNote = `excluding the National Capital Region (${int(nat.civilians?.ncr)} on its own)`;
    }
    civ = row("National Defence civilians", int(p.civilians), ncrNote);
  }
  const va = p.value_added_cad == null ? "no figure" : money(p.value_added_cad);
  const area = p.area_km2 >= 10 ? int(p.area_km2) : Number(p.area_km2).toFixed(1);
  const v = doc.vintage || {};
  return {
    title: "Defence",
    html: [
      row("Serving members", p.serving == null ? "no figure" : int(p.serving),
        p.serving_share == null ? "" : `${pct(p.serving_share, 2)} of residents 17+`),
      civ,
      row("Value added of Defence services", va,
        p.value_added_share == null ? "" : `${pct(p.value_added_share, 1)} of GDP`),
      row("Defence properties", int(p.properties), `${area} km² of land`),
      `<p class="muted">${esc(doc.rules?.serving)} ${esc(v.serving || "")}.
        ${esc(doc.rules?.civilians)} ${esc(v.civilians || "")}.
        ${esc(doc.rules?.value_added)} ${esc(v.value_added || "")}.</p>`,
    ].join(""),
  };
}

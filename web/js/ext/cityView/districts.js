// City View "Districts": the city's industry specialisation (districts.json, 2021 Census, people
// counted where they live) as strategy-game districts, plus the Encampment tier (districts.json
// `encampments`, with property names from military.json).
//
//   cityDistricts(dd, mil, id) → [district]   strongest first, with what the dock and the map
//                                              plaques need ({id, name, short, color, icon, …})
//   badgeOf(dd, id) → {label, text, color, icon, district} | null | undefined   the city type
//   districtsHtml(m, dd, mil) → HTML           the section body
//   badgeHtml(m, dd) → HTML                    the header badge
import { esc, int, pct } from "../../format.js";
import { compact } from "./fmt.js";
import { icon } from "../../ui/icon.js";
import { hasIcon } from "../../icons.js";

// The catalog's d-* icons are not drawn yet; until they are, a near icon stands in.
const FALLBACK = {
  campus: ["y-science", "🎓"], commercial_hub: ["i-finance", "💰"],
  industrial_zone: ["i-manufacturing", "🏭"], harbor: ["i-transportation", "⚓"],
  theater_square: ["i-arts", "🎭"], entertainment_complex: ["i-accommodation", "🎡"],
  aerodrome: ["i-transportation", "✈️"], government_plaza: ["i-public_admin", "🏛"],
  encampment: [null, "⛺"], aqueduct: ["i-utilities", "💧"],
};
const SHORT = {
  campus: "Campus", commercial_hub: "Commerce", industrial_zone: "Industry", harbor: "Harbour",
  theater_square: "Theatre", entertainment_complex: "Leisure", aerodrome: "Aerodrome",
  government_plaza: "Gov. plaza", encampment: "Encampment", aqueduct: "Aqueduct",
};
const TIER = { garrison: "Garrison", fortress: "Fortress" };

const catalogOf = (dd) => new Map((dd?.catalog || []).map((c) => [c.id, c]));

export function iconFor(id, cat) {
  if (cat?.icon && hasIcon(cat.icon)) return cat.icon;
  const f = FALLBACK[id]?.[0];
  return f && hasIcon(f) ? f : null;
}

function entry(d, c, dd, camp) {
  const spec = d.via === "specialty" && d.sub;
  return {
    ...d, name: c.name, color: c.color, icon: iconFor(d.id, c), emoji: FALLBACK[d.id][1], cat: c,
    subName: d.sub ? c.sub[d.sub] || dd.industries[d.sub]?.title || d.sub : null,
    // A speciality-qualified district is labelled on the map by that speciality.
    short: spec ? c.sub[d.sub] : SHORT[d.id], mapLq: spec ? d.sub_lq : d.lq,
    camp: d.id === "encampment" ? camp : null,
  };
}

/** The city's districts, strongest first, with its Encampment merged in (or added last). */
export function cityDistricts(dd, id) {
  const cat = catalogOf(dd);
  const camp = dd?.encampments?.[id] || null;
  const out = (dd?.cities?.[id]?.districts || []).map((d) => entry(d, cat.get(d.id), dd, camp));
  if (camp && !out.some((d) => d.id === "encampment")) {
    const c = cat.get("encampment");
    out.push({ id: "encampment", name: c.name, color: c.color, icon: iconFor("encampment", c),
      emoji: "⛺", cat: c, lq: null, emp: null, short: TIER[camp.tier], mapLq: null, camp,
      campOnly: true });
  }
  return out;
}

/** The city-type badge; undefined while districts.json is loading, null when there is none. */
export function badgeOf(dd, id) {
  if (!dd) return dd;
  const row = dd.cities[id];
  if (!row) return null;
  if (!row.badge) {
    return { label: "Diversified", text: "No district passes the rule: no industry group stands "
      + "out.", color: "#6a7484", icon: null, district: null };
  }
  const c = catalogOf(dd).get(row.badge.district);
  return { ...row.badge, color: c.color, icon: iconFor(c.id, c), emoji: FALLBACK[c.id][1] };
}

export function badgeHtml(m, dd) {
  const b = badgeOf(dd, m.city.id);
  if (!b) return "";
  return `<span class="cv-type${b.district ? "" : " plain"}" style="--tc:${esc(b.color)}" `
    + `title="City type: ${esc(b.text)} (${esc(dd.vintage)}, workers by where they live)">`
    + `<span class="cv-type-ic">${icon(b.icon, b.emoji || "◆", { size: 13 })}</span>`
    + `${esc(b.label)}</span>`;
}

function lqTag(lq, tip) {
  if (lq == null) return "";
  const cls = lq >= 1.25 ? "hi" : lq <= 0.75 ? "lo" : "mid";
  const t = tip || `Location quotient: ${lq.toFixed(2)}× Canada's share of workers`;
  return `<span class="cv-lq ${cls}" title="${esc(t)}">×${lq.toFixed(1)}</span>`;
}

function campHtml(camp, mil) {
  const names = new Map((mil?.installations || []).map((i) => [i.id, i.name]));
  const props = camp.properties.map((p) => names.get(p)).filter(Boolean).slice(0, 5);
  const more = camp.property_count - props.length;
  return `<div class="cv-dc-mil"><p><b>${esc(TIER[camp.tier])}</b>: ${int(camp.serving)} `
    + `residents currently serving in the Canadian Armed Forces, ${pct(camp.serving_share, 1)} of `
    + `people 17 and over.</p>${props.length ? `<p class="cv-dc-inst">${props.map((n) =>
      `<span>${esc(n)}</span>`).join("")}${more > 0 ? `<small>+${more} more</small>` : ""}</p>`
      : ""}</div>`;
}

function districtCard(d, mil) {
  const c = d.cat;
  const facts = d.emp == null ? "" : `<div class="cv-dc-f"><div><span>Workers</span><b>`
    + `${compact(d.emp)}</b><small>${pct(d.share, 1)} of the city</small></div>`
    + `<div title="Workers above the national norm: workers − workers ÷ LQ (how districts are `
    + `ranked)"><span>Above norm</span><b>${compact(Math.max(0, d.strength))}</b>`
    + "<small>workers</small></div></div>";
  const spec = !d.subName ? "" : `<p class="cv-dc-sub">${d.via === "specialty"
    ? "Qualifies through" : "Strongest speciality"}: <b>${esc(d.subName)}</b> ${lqTag(d.sub_lq)}`
    + ` <small>${compact(d.sub_emp)} workers</small>${d.via === "specialty" ? `<br><small>The `
    + `district's industries as a whole are ${d.lq.toFixed(2)}× Canada's share; this speciality `
    + "alone passes the rule.</small>" : ""}</p>`;
  const title = d.camp ? `${esc(d.name)} · ${esc(TIER[d.camp.tier])}` : esc(d.name);
  return `<div class="cv-dc" style="--dc:${esc(d.color)}" title="${esc(c.description)}">
    <div class="cv-dc-h"><span class="cv-dc-hex">${icon(d.icon, d.emoji, { size: 18 })}</span>
      <div class="cv-dc-t"><b>${title}</b><small>${esc(c.description)}</small></div>
      ${lqTag(d.lq)}</div>
    ${facts}${spec}${d.camp ? campHtml(d.camp, mil) : ""}
    ${c.caveat ? `<p class="cv-dc-cav">${esc(c.caveat)}</p>` : ""}</div>`;
}

function topTable(row, dd) {
  if (!row?.top.length) return "";
  const max = Math.max(...row.top.map((t) => t.lq), 1);
  const width = (lq) => ((Math.log(1 + lq) / Math.log(1 + max)) * 100).toFixed(1);
  return `<h4 class="cv-h4">Most specialised industries <span class="muted">by location
    quotient</span></h4><div class="cv-top" role="table" aria-label="Most specialised industries">
    <div class="cv-top-r cv-top-hd" role="row"><span role="columnheader">Industry</span>
      <span role="columnheader">Workers</span><span role="columnheader">×Canada</span></div>
    ${row.top.map((t) => {
      const title = dd.industries[t.naics]?.title || `NAICS ${t.naics}`;
      return `<div class="cv-top-r" role="row" title="${esc(title)} (NAICS ${esc(t.naics)})">
        <span role="cell" class="cv-top-n">${esc(title)}<i style="width:${width(t.lq)}%"></i></span>
        <span role="cell">${compact(t.emp)}</span><span role="cell"><b>${t.lq.toFixed(1)}</b></span>
        </div>`;
    }).join("")}</div>`;
}

function lead(m, row, b, dd) {
  if (!row) {
    return `<p class="cv-lead">No fetched table counts workers by detailed industry for `
      + `${esc(m.city.name)}, a census subdivision, so it has no industry districts.</p>`;
  }
  const type = b?.district ? `<b class="cv-type-l" style="--tc:${esc(b.color)}">${esc(b.label)}`
    + `</b> · ${esc(b.text)}. ` : "";
  return `<p class="cv-lead">${type}${int(row.emp)} employed residents (Canada `
    + `${int(dd.national.emp)}).</p>`;
}

/** The Districts section body. dd: districts.json (undefined while loading, null when missing). */
export function districtsHtml(m, dd, mil) {
  if (dd === undefined) return `<p class="muted cv-note">Loading districts…</p>`;
  if (!dd) return `<p class="muted cv-note">District data is not available.</p>`;
  const row = dd.cities[m.city.id];
  const list = cityDistricts(dd, m.city.id);
  const cards = list.length ? `<div class="cv-dcs">${list.map((d) => districtCard(d, mil))
    .join("")}</div>` : row ? `<p class="muted cv-note">No district passes the rule here: the `
    + "city's workers are spread like Canada's.</p>" : "";
  const camp = list.some((d) => d.camp) ? `<p><b>Encampment tier</b>: ${esc(dd.rule.encampment)}`
    + "</p>" : "";
  return `${lead(m, row, badgeOf(dd, m.city.id), dd)}${cards}${topTable(row, dd)}
    <div class="cv-schematic"><p><b>◆ On the map</b> each district stands as a plaque on a city
      hex near the centre. The positions are schematic: they show what the city's residents do
      for a living, not where the jobs are.</p></div>
    <details class="cv-more cv-rule"><summary>How districts are chosen</summary>
      <p>${esc(dd.rule.text)}</p><p>${esc(dd.rule.residence)}</p>${camp}</details>
    <p class="cv-note">${esc(dd.vintage)}, Statistics Canada table 98-10-0448 (employed people by
      industry, NAICS 2017). ×N = location quotient against Canada.</p>`;
}

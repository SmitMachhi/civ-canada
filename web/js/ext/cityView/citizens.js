// City View "Citizens" rows: the city's people as rows of small figures (citizens.json, 2021
// Census).
//
//   citizensHtml(m, data) → HTML      the rows (placeholders for the figure canvases)
//   mountCitizens(host, m, data)       paints the figures and wires the hover / focus read-out
//
// Each row: N figures (workforce 20, ages 10, commute 10 from the file; the other rows 10, rounded
// here with the same largest-remainder method), a caption ("each figure ≈ 72K workers"), a read-out
// line a hovered or focused figure fills, and a thin bar of Canada's mix. A row with no published
// figures says why, never drawn as zeros.
import { esc, pct } from "../../format.js";
import { compact } from "./fmt.js";
import { categoryColor, figureCopy } from "./figures.js";
import { ROWS, SHORT, sentence } from "./citizenText.js";

/** Largest-remainder rounding of counts into n figures (the pipeline's method). */
export function largestRemainder(counts, keys, n) {
  const tot = keys.reduce((a, k) => a + (counts[k] || 0), 0);
  if (!(tot > 0)) return null;
  const raw = keys.map((k) => ((counts[k] || 0) / tot) * n);
  const out = raw.map(Math.floor);
  const left = n - out.reduce((a, v) => a + v, 0);
  const order = raw.map((v, j) => [v - Math.floor(v), j])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; k < left; k++) out[order[k][1]]++;
  return Object.fromEntries(keys.map((k, j) => [k, out[j]]));
}

const color = (k) => esc(categoryColor(k));
const short = (k) => SHORT[k] || k;

function chip(v, nat, fmt, lbl, tip) {
  if (v == null) return "";
  return `<div class="cv-cz-chip" title="${esc(tip)}"><b>${fmt(v)}</b><span>${esc(lbl)}</span>`
    + `${nat != null ? `<small>Canada ${fmt(nat)}</small>` : ""}</div>`;
}

// Why a row is empty here (citizens.json): a fill city (a census subdivision, 7-digit id) has its
// own reason; any other place has none of the table's figures.
const whyMissing = (data, row, cityId) => (String(cityId).length === 7
  ? data.missing_csd?.[row] : null) ?? data.missing?.[row] ?? "";

function missingRow(rd, msg) {
  return `<div class="cv-cz-row missing" data-row="${rd.id}"><div class="cv-cz-h"><b>`
    + `${esc(rd.title)}</b><span>${esc(rd.sub)}</span></div>`
    + `${msg ? `<p class="muted cv-note">${esc(msg)}</p>` : ""}</div>`;
}

function legend(rd, keys, row, natRow, figs, specs) {
  return keys.map((k) => {
    const sh = row.shares[k], nat = natRow?.shares?.[k];
    const sp = specs.get(`${rd.id}|${k}`);
    const chev = sp ? `<em class="${sp.ratio >= 1 ? "up" : "down"}" title="${sp.ratio.toFixed(1)}×`
      + ` Canada's share">${sp.ratio >= 1 ? "▲" : "▼"}</em>` : "";
    const tip = `${short(k)}: ${pct(sh, 1)}${nat != null ? ` (Canada ${pct(nat, 1)})` : ""}`
      + `${figs[k] ? "" : ". Rounds to no figure."}`;
    return `<span class="cv-cz-k${figs[k] ? "" : " zero"}" data-k="${esc(k)}" title="${esc(tip)}">`
      + `<i style="background:${color(k)}"></i>${esc(short(k))} <small>${pct(sh, 0)}</small>`
      + `${chev}</span>`;
  }).join("");
}

function natBar(keys, natRow) {
  if (!natRow?.shares) return "";
  const parts = keys.map((k) => {
    const s = natRow.shares[k] || 0;
    return s > 0 ? `<i style="flex:${s};background:${color(k)}" title="${esc(short(k))}: `
      + `${pct(s, 1)} in Canada"></i>` : "";
  }).join("");
  return `<div class="cv-cz-ca" title="Canada's mix, same order"><span>CA</span>`
    + `<div>${parts}</div></div>`;
}

function rowHtml(rd, row0, data, cityId) {
  const row = row0[rd.id], natRow = data.national[rd.id];
  if (!row) return missingRow(rd, whyMissing(data, rd.id, cityId));
  const keys = data.groups[rd.id].map((g) => g.key);
  const n = data.figures[rd.id] ?? rd.n;
  const figs = row.figures || largestRemainder(row.counts, keys, n);
  const specs = new Map((row0.specialists || []).map((s) => [`${s.row}|${s.key}`, s]));
  const cells = [];
  for (const k of keys) {
    const sp = specs.get(`${rd.id}|${k}`);
    const mark = sp ? (sp.ratio >= 1 ? " up" : " down") : "";
    for (let j = 0; j < figs[k]; j++) {
      cells.push(`<span class="cv-fig${mark}" tabindex="${j ? -1 : 0}" role="img" `
        + `data-k="${esc(k)}" aria-label="${esc(short(k))}"></span>`);
    }
  }
  const med = rd.id === "age" && row.median != null
    ? ` · median age ${row.median.toFixed(1)} (Canada ${natRow.median.toFixed(1)})` : "";
  const cap = `Each figure ≈ ${compact(row.total / n)} ${rd.noun[1]} · `
    + `${compact(row.total)} in all${med}`;
  const label = keys.filter((k) => figs[k]).map((k) => `${figs[k]} of ${n} ${short(k)}`).join(", ");
  const note = data.notes[rd.id] && rd.id !== "birthplace"
    ? `<p class="cv-note">${esc(data.notes[rd.id])}</p>` : "";
  return `<div class="cv-cz-row" data-row="${rd.id}" style="--n:${n}"><div class="cv-cz-h"><b>`
    + `${esc(rd.title)}</b><span>${esc(rd.sub)}</span></div>`
    + `<div class="cv-figs" role="group" aria-label="${esc(rd.title)}: ${esc(label)}">`
    + `${cells.join("")}</div>${natBar(keys, natRow)}`
    + `<div class="cv-cz-out" aria-live="polite" data-default="${esc(cap)}">${esc(cap)}</div>`
    + `<div class="cv-cz-legend">${legend(rd, keys, row, natRow, figs, specs)}</div>${note}</div>`;
}

function standout(row0, data) {
  const top = (row0.specialists || []).find((s) => s.ratio >= data.rule.specialist_high);
  const rd = ROWS.find((r) => r.id === top?.row);
  if (!rd) return "";
  const lbl = data.groups[top.row].find((g) => g.key === top.key)?.label || top.key;
  return `<div class="cv-great" style="--fc:${color(top.key)}"><span class="cv-great-fig" `
    + `data-great="${esc(top.key)}" aria-hidden="true"></span><div><small>Standout citizens`
    + `</small><b>${esc(lbl)}</b><span>${pct(top.share, 1)} of ${esc(rd.noun[1])} here, `
    + `${pct(top.national, 1)} in Canada: ${top.ratio.toFixed(1)}× Canada's share.</span>`
    + "</div></div>";
}

/** The Citizens rows. data = citizens.json (or null / undefined while loading). */
export function citizensHtml(m, data) {
  const c = m.city;
  if (data === undefined) return `<p class="muted cv-note">Loading the citizen mix…</p>`;
  if (!data) return `<p class="muted cv-note">The citizen mix is not available.</p>`;
  const row0 = data.cities[c.id];
  if (!row0) {
    return `<p class="muted cv-note">These ${esc(data.vintage)} tables cover census metropolitan `
      + `areas and agglomerations only. ${esc(c.name)} is a census subdivision, so there are no `
      + "citizen figures here.</p>";
  }
  const nat = data.national;
  const born = row0.birthplace?.born_in_province;
  return `<div class="cv-cz-top">
      ${chip(row0.age?.median, nat.age.median, (v) => v.toFixed(1), "median age", "Median age")}
      ${chip(row0.education?.bachelors_plus, nat.education.bachelors_plus, (v) => pct(v, 0),
        "have a degree", "Adults 25+ with a bachelor's degree or higher")}
      ${chip(row0.origin?.immigrant, nat.origin.immigrant, (v) => pct(v, 0), "immigrants",
        "Immigrants among residents in private households")}
      ${chip(born, nat.birthplace.born_in_province, (v) => pct(v, 0), "born in the province",
        "Residents born in the province or territory where they live")}
    </div>
    ${standout(row0, data)}
    <div class="cv-cz">${ROWS.map((rd) => rowHtml(rd, row0, data, c.id)).join("")}</div>
    <p class="cv-note">${esc(data.vintage)}, Statistics Canada tables 98-10-0449, 98-10-0020,
      98-10-0457, 98-10-0384 and 98-10-0302 and the Census Profile. Figures are rounded (largest
      remainder) so each row adds up; hover or tap a figure for its share. ▲▼ = at least 1.5× or
      at most 0.67× Canada's share. Commute counts workers, not all residents.</p>`;
}

function wireRow(rowEl, row, natRow, m, rd) {
  const out = rowEl.querySelector(".cv-cz-out");
  const show = (k) => {
    rowEl.querySelectorAll("[data-k]").forEach((el) => {
      el.classList.toggle("lit", el.dataset.k === k);
    });
    rowEl.classList.toggle("focus", !!k);
    out.classList.toggle("on", !!k);
    if (!k) {
      out.textContent = out.dataset.default;
      return;
    }
    const sh = row.shares[k], nat = natRow?.shares?.[k];
    out.innerHTML = `${esc(sentence(k, sh, nat, m.city.name, rd.noun))}<small>${pct(sh, 1)} here`
      + `${nat != null ? ` · ${pct(nat, 1)} in Canada` : ""}`
      + ` · ≈${compact(row.counts[k])} people</small>`;
  };
  let pinned = null;
  const keyOf = (e) => e.target.closest("[data-k]")?.dataset.k;
  rowEl.addEventListener("pointerover", (e) => { if (keyOf(e)) show(keyOf(e)); });
  rowEl.addEventListener("pointerleave", () => show(pinned));
  rowEl.addEventListener("focusin", (e) => { if (keyOf(e)) show(keyOf(e)); });
  rowEl.addEventListener("focusout", () => show(pinned));
  // A tap pins the category (phones have no hover); another tap on it lets go.
  rowEl.addEventListener("click", (e) => {
    if (!keyOf(e)) return;
    pinned = pinned === keyOf(e) ? null : keyOf(e);
    show(pinned);
  });
}

/** Paint the figure canvases and wire the read-outs. */
export function mountCitizens(host, m, data) {
  const row0 = data?.cities?.[m.city.id];
  if (!host || !row0) return;
  const dpr = Math.min(3, Math.max(1, Math.round((devicePixelRatio || 1) * 2) / 2));
  host.querySelectorAll(".cv-fig").forEach((el) => {
    el.replaceChildren(figureCopy(el.dataset.k, 36, dpr));
  });
  const g = host.querySelector("[data-great]");
  if (g) g.replaceChildren(figureCopy(g.dataset.great, 36, dpr));
  host.querySelectorAll(".cv-cz-row[data-row]:not(.missing)").forEach((rowEl) => {
    const rd = ROWS.find((r) => r.id === rowEl.dataset.row);
    wireRow(rowEl, row0[rd.id], data.national[rd.id], m, rd);
  });
}

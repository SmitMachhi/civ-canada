// Almanac pages that list what the data files hold: every lens, every resource type and every
// source with its downloaded files.
import { esc } from "../../format.js";
import { parseHex, luminance } from "../../color.js";
import { icon, glyph } from "../icon.js";
import { h2, ruleParas } from "./basics.js";

const CATEGORY = { energy: "Energy", mineral: "Minerals", agri: "Agriculture" };

const srcName = (data, id) => data.sources?.find((s) => s.id === id)?.title || id || "";

// Glyph colour that reads on a resource medallion (dark on light faces such as nuclear yellow or
// silver).
const inkOn = (hex) => {
  try {
    const light = /^#[0-9a-f]{6}$/i.test(hex || "") && luminance(parseHex(hex)) > 0.4;
    return light ? "#1c1710" : "#f8f0d8";
  } catch {
    return "#f8f0d8";
  }
};

const HOVER =
  "<p>The legend shows how many hexes fall at each value. Hover or drag on it to show " +
  "only that range on the map.</p>";

function lensEntry(data, l) {
  const range = `${l.domain[0].toLocaleString()}–${l.domain[1].toLocaleString()}`;
  const better = l.higher_is === "good" ? " · higher is better"
    : l.higher_is === "bad" ? " · higher is worse" : "";
  const src = l.source ? " · " + esc(srcName(data, l.source)) : "";
  const ramp = (l.ramp || []).map(esc).join(",");
  const tail = better + src;
  return `
          <div class="lens-entry"><div class="le-ic">${glyph(l, 26)}</div><div>
          <h4>${esc(l.name)}</h4><p>${esc(l.description)}<br>
          <i class="le-ramp" style="background:linear-gradient(90deg, ${ramp})"></i>
          <span class="muted">Scale: ${esc(l.scale)}, ${range} ${esc(l.unit)}${tail}</span>` +
    "</p></div></div>";
}

function lensGroup(data, g) {
  const ls = data.lenses.lenses.filter((l) => !g.id || l.group === g.id);
  if (!ls.length) {
    return "";
  }
  const gi = icon(`g-${g.id}`, "", { size: 16 });
  const head = g.name ? `<h3 class="grp">${gi} ${esc(g.name)}</h3>` : "";
  return head + ls.map((l) => lensEntry(data, l)).join("");
}

export const lensesPage = (data) => `
      ${h2("layers", "▤", "Lenses")}
      <p>Lenses recolour the map by one measure, built from census division data
      (${esc(data.lenses.vintage)}). Each hex is sampled at 7 points. A division covering some of
      them is assumed to cover that share of the hex. A small division that no sample hits is
      added to the hex nearest its centre. The other division figures are averaged over the
      divisions in a hex, weighted by their people in it. Each legend states its lens's caveat.</p>
      ${HOVER}
      ${(data.lenses.groups || [{ id: null, name: "" }]).map((g) => lensGroup(data, g)).join("")}
      ${(data.lenses.omitted || []).length ? `<h3 class="grp" id="lens-omitted">Not available for
        Canada</h3>
        ${data.lenses.omitted.map((o) => `<p><b>${esc(o.name)}</b>: ${esc(o.reason)}</p>`)
          .join("")}` : ""}`;

function resourceRow(data, t, count) {
  const face = `background:${esc(t.color || "#24384f")};color:${inkOn(t.color)}`;
  const unit = t.unit ? `<br><span class="muted">value in ${esc(t.unit)}</span>` : "";
  const src = esc(srcName(data, t.source));
  return `<tr>
          <td class="ic"><span class="res-ic" style="${face}">${glyph(t, 20)}</span></td>
          <td class="nm"><b>${esc(t.name)}</b>${unit}</td>
          <td>${esc(t.description || "")}<br><span class="muted">Source: ${src}</span></td>
          <td class="num">${count.get(t.id) || 0}</td></tr>`;
}

function resourceTable(data, c, count) {
  const types = data.resources.types.filter((t) => (t.category || "other") === c);
  return `<h4>${esc(CATEGORY[c] || c)}</h4><table class="res-table">
        <tr><th></th><th>Type</th><th>What counts</th><th>Sites</th></tr>
        ${types.map((t) => resourceRow(data, t, count)).join("")}</table>`;
}

export function resourcesPage(data) {
  const r = data.resources;
  if (!r?.types?.length) {
    const none = `<p class="muted">This data build has no resources layer.</p>`;
    return `${h2("resources", "⛏️", "Resources")}${none}`;
  }
  const count = new Map();
  for (const it of r.items || []) {
    count.set(it.type, (count.get(it.type) || 0) + 1);
  }
  const cats = [...new Set(r.types.map((t) => t.category || "other"))];
  return `
      ${h2("resources", "⛏️", "Resources")}
      <p>Resources mark Canada's power plants of 100 MW or more, hexes with 100 MW or more of
      wind or solar, and every producing mine and oil and gas field on NRCan's Map 900A, on the
      tiles where they are. Wind is current to 2025; the other plants are a 2017 snapshot; the
      mines and fields are the 2025 map. Each site shows its own vintage. No public source sizes
      a mine or field, so they carry no value and appear only once you zoom in to a region;
      zoomed out, each province shows its biggest power sites. Press <b>R</b> to show or hide
      them.</p>
      ${ruleParas(r.rules)}
      ${cats.map((c) => resourceTable(data, c, count)).join("")}`;
}

function sourceFile(f) {
  const day = esc((f.retrieved || "").slice(0, 10));
  const mb = ((f.bytes || 0) / 1e6).toFixed(1);
  return `<tr><td><code>${esc(f.url)}</code></td>` +
    `<td class="muted" style="white-space:nowrap">${day}<br>${mb} MB</td></tr>`;
}

const licenceLink = (l) => (l.license_url
  ? `<a href="${esc(l.license_url)}" target="_blank" rel="noopener">${esc(l.license)}</a>`
  : esc(l.license));

// Each licence (linked) and the exact credit text the licences ask for, from sources.json.
function sourceEntry(s) {
  const vintage = s.vintage ? " · " + esc(s.vintage) : "";
  const licence = [s, ...(s.more_licenses || [])].map(licenceLink).join("; ");
  return `
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.description)}<br>
        <span class="muted">${esc(s.publisher)} · ${licence}${vintage} ·
        <a href="${esc(s.homepage)}" target="_blank" rel="noopener">homepage</a></span></p>
        <p class="muted"><i>Attribution:</i> ${esc(s.attribution)}</p>
        <table>${(s.files || []).map(sourceFile).join("")}</table>`;
}

export const sourcesPage = (data) => `
      ${h2("pedia", "📖", "Sources")}
      ${data.sources.map(sourceEntry).join("")}`;

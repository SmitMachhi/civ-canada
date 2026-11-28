import { esc, int, popShort, compact } from "../format.js";
import { formatLensValue } from "./lenses.js";
import { glyph } from "./icon.js";
import { estMark } from "./estimate.js";
import { FOREIGN } from "../world.js";

const el = () => document.getElementById("tooltip");

const nameOf = (table, id) => table.find((t) => t.id === id)?.name;
const muted = (html) => `<span class="muted">${html}</span>`;

export function showCellTooltip(mx, my, w, i, lens, showResources = true) {
  const raw = w.raw;
  const lines = [];
  const city = w.cityByCell.get(i);
  if (city) {
    lines.push(`<b>${esc(city.name)}</b> ${muted(`· ${popShort(city.population)} people`)}`);
  }

  const wt = w.water[i];
  if (wt) {
    const depth = raw.elev[i] < 0 ? ` ${muted(`· ${int(-raw.elev[i])} m deep`)}` : "";
    lines.push(`<b>${esc(nameOf(w.tables.water, wt) || "Water")}</b>${depth}`);
  } else {
    const cover = w.cover[i] > 0 ? nameOf(w.tables.cover, w.cover[i]) : null;
    const relief = w.relief[i] > 0 ? nameOf(w.tables.relief, w.relief[i]) : null;
    const terrain = [cover, relief].filter(Boolean).join(" · ") || (relief ?? "Land");
    lines.push(`<b>${esc(terrain)}</b> ${muted(`· ${int(raw.elev[i])} m`)}`);
  }
  const o = raw.owner[i];
  if (o >= 0) {
    const division = raw.division[i] >= 0 ? raw.divisions[raw.division[i]].name + ", " : "";
    lines.push(`${esc(division)}${esc(raw.provinces[o].name)}`);
    const value = lens && formatLensValue(lens, lens.values[i]);
    if (lens) {
      const mark = lens.values[i] == null ? "" : estMark(lens.estimate, 11);
      lines.push(`${glyph(lens, 13)} ${esc(lens.name)}: <span class="nowrap"><b>${value}</b>`
        + `${mark}</span>`);
    }
  } else if (o === FOREIGN) {
    lines.push(muted("Beyond the borders (not mapped)"));
  }
  const res = showResources && w.resources?.byCell.get(i);
  if (res) {
    lines.push(...resourceLines(w.resources, res));
  }
  if (city) {
    lines.push(muted("Click to open the city"));
  } else if (o >= 0) {
    lines.push(muted(`Click to open ${esc(raw.provinces[o].name)}`));
  }
  showTooltipAt(mx, my, lines.join("<br>"));
}

// A site's size as text: blank when unreported, whole below a million, else compact.
function siteSize(v) {
  if (v == null) {
    return "";
  }
  return Math.abs(v) < 1e6 ? int(v) : compact(v);
}

// " unit" (escaped) after a size, or nothing when the type has no unit.
function unitSuffix(unit) {
  if (unit) {
    return " " + esc(unit);
  }
  return "";
}

// Up to four resource sites on the cell, each with its value, then "+N more".
function resourceLines(resources, res) {
  const lines = [];
  for (const [k, it] of res.slice(0, 4).entries()) {
    const t = resources.typeById.get(it.type);
    const v = it.value;
    const num = siteSize(v);
    // no size figure (null) says so, as the City View's site list does: never a blank
    const val = num ? ` · ${num}${unitSuffix(t.unit)}` : " · size not reported";
    const kind = it.name && it.name !== t.name ? ` ${muted(`· ${esc(t.name)}${val}`)}` : muted(val);
    const color = esc(t.color || "#efe4c6");
    const name = esc(it.name || t.name);
    lines.push(`<span style="color:${color}">${glyph(t, 13)}</span> ${name}${kind}`);
    // The first site's detail and every site's vintage: the layer mixes 2017, 2025 and 2026 data.
    const more = k === 0 && it.detail ? `${esc(it.detail)} · ` : "";
    const when = esc(it.vintage || "");
    if (when) {
      lines.push(muted(`&nbsp;&nbsp;${more}${when}`));
    }
  }
  if (res.length > 4) {
    lines.push(muted(`+${res.length - 4} more`));
  }
  return lines;
}

/**
 * A tooltip with ready-made content: a string is HTML (escape any data yourself with format.js
 * esc), {text} is plain text. Used for registered static layers' tooltip(item).
 */
export function showHtmlTooltip(mx, my, content) {
  if (content == null || content === "") {
    return hideTooltip();
  }
  const html = typeof content === "string" ? content : esc(content.text ?? "");
  showTooltipAt(mx, my, html);
}

export function showCityTooltip(mx, my, city) {
  showTooltipAt(mx, my, `<b>${esc(city.full)}</b><br>${muted("Click to open the city")}`);
}

export function showTooltipAt(mx, my, html) {
  const t = el();
  t.innerHTML = html;
  t.hidden = false;
  const r = t.getBoundingClientRect();
  t.style.left = Math.max(4, Math.min(window.innerWidth - r.width - 8, mx + 16)) + "px";
  t.style.top = Math.max(4, Math.min(window.innerHeight - r.height - 8, my + 16)) + "px";
}

export function hideTooltip() {
  el().hidden = true;
}

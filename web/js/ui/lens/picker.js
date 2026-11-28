// The lens dock's quick row (Terrain + the 3 most recent lenses) and the grouped lens picker.
// D is the dock state initLensDock makes.
import { esc } from "../../format.js";
import { icon, glyph } from "../icon.js";

export const TERRAIN = { id: null, icon: "terrain", emoji: "🗺️", name: "Terrain" };
const RECENT_KEY = "civcanada.recentLenses";
const OLD_RECENT_KEY = "civusa.recentLenses"; // read once, so nobody loses their recent lenses

export const loadRecent = () => {
  try {
    let raw = localStorage.getItem(RECENT_KEY);
    if (raw == null && (raw = localStorage.getItem(OLD_RECENT_KEY)) != null) {
      localStorage.setItem(RECENT_KEY, raw);
      localStorage.removeItem(OLD_RECENT_KEY);
    }
    const v = JSON.parse(raw || "null");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : null;
  } catch {
    return null;
  }
};
export const saveRecent = (ids) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(ids)); } catch { /* private mode: fine */ }
};

// CSS gradient stops: a smooth ramp, or hard-edged blocks for a categorical lens.
const rampStops = (l) => (l.format === "category"
  ? l.ramp.map((c, k, a) => `${esc(c)} ${(k / a.length) * 100}% ${((k + 1) / a.length) * 100}%`)
    .join(",")
  : l.ramp.map(esc).join(","));
const isActive = (D, l) => (l.id ?? null) === (D.active?.id ?? null);
// The lens whose values are on their way (main/lens.js c.pendingLens): marked busy until they land.
const isBusy = (D, l) => !!l.id && l.id === D.loading;
const btnClass = (D, l) => [isActive(D, l) && "active", isBusy(D, l) && "loading"]
  .filter(Boolean).join(" ");
const busyAttr = (D, l) => (isBusy(D, l) ? ' aria-busy="true"' : "");

export function renderQuick(D) {
  const { quick, moreBtn, active, recent } = D;
  const quickBtn = (l) => `<button class="lens-btn ${btnClass(D, l)}"${busyAttr(D, l)} `
    + `data-id="${esc(l.id ?? "")}" aria-pressed="${isActive(D, l)}"
      title="${esc(l.name)}${l.id ? " lens" : " (no lens)"}">${glyph(l, 15)}`
    + `<span>${esc(l.name)}</span></button>`;
  const row = [TERRAIN, ...recent.map((id) => D.byId.get(id)).filter(Boolean)];
  quick.innerHTML = row.map(quickBtn).join("");
  const inRow = !active || recent.includes(active.id);
  moreBtn.classList.toggle("active", !inRow);
  const away = !!D.loading && !recent.includes(D.loading);
  moreBtn.classList.toggle("loading", away);
  if (away) {
    moreBtn.setAttribute("aria-busy", "true");
  } else {
    moreBtn.removeAttribute("aria-busy");
  }
  const label = inRow ? "Lenses" : esc(active.name);
  moreBtn.innerHTML = `${icon("layers", "▤", { size: 15 })}<span>${label}`
    + `</span><span class="caret" aria-hidden="true">▾</span>`;
  moreBtn.title = "All lenses (L cycles)";
  moreBtn.hidden = !D.lenses.length;
}

function tileHtml(D, l) {
  const ramp = l.ramp
    ? `<i class="lp-ramp" style="background:linear-gradient(90deg, ${rampStops(l)})"></i>`
    : `<i class="lp-ramp terrain"></i>`;
  return `<button class="lp-tile ${btnClass(D, l)}"${busyAttr(D, l)} `
    + `data-id="${esc(l.id ?? "")}" aria-pressed="${isActive(D, l)}"
        title="${esc(l.description || l.name)}">
        <span class="lp-ic">${glyph(l, 20)}</span><span class="lp-nm">${esc(l.name)}</span>
        ${ramp}
      </button>`;
}

export function renderPicker(D) {
  const { lensFile, lenses } = D;
  const groups = [...(lensFile?.groups || [])];
  const known = new Set(groups.map((g) => g.id));
  if (lenses.some((l) => !known.has(l.group))) {
    groups.push({ id: "__other", name: "Other" });
  }
  const sec = (g, items) => !items.length ? "" : `<section class="lp-group"><h4>`
    + `${icon(g.icon || `g-${g.id}`, "", { size: 14 })}${esc(g.name)}</h4>
        <div class="lp-tiles">${items.map((l) => tileHtml(D, l)).join("")}</div></section>`;
  const inGroup = (g) => lenses.filter((l) => (g.id === "__other" ? !known.has(l.group)
    : l.group === g.id));
  D.picker.innerHTML = `<div class="lp-head"><span>Choose a lens</span>`
    + `<button class="icon-btn lp-close" aria-label="Close lens picker">`
    + `${icon("close", "✕", { size: 12 })}</button></div>
      <div class="lp-body">
      ${sec({ id: "base", name: "Base map", icon: "terrain" }, [TERRAIN])}
      ${groups.map((g) => sec(g, inGroup(g))).join("")}
      </div>${omittedFoot(lensFile?.omitted)}`;
}

// The upstream lenses Canada has no data for (lenses.json `omitted`), with the Almanac's reasons
// one click away. No data-id: the click handler must not take it for a lens.
function omittedFoot(omitted) {
  if (!omitted?.length) {
    return "";
  }
  return `<p class="lp-foot">Not available for Canada: ${omitted.map((o) => esc(o.name))
    .join(", ")}. <button type="button" class="lp-why">Why ›</button></p>`;
}

export function openPicker(D) {
  renderPicker(D);
  D.restoreFocus = document.activeElement;
  D.picker.hidden = false;
  D.legend.classList.add("behind");
  D.moreBtn.setAttribute("aria-expanded", "true");
  (D.picker.querySelector(".lp-tile.active") || D.picker.querySelector(".lp-tile"))?.focus();
}

export function closePicker(D, restore = true) {
  const { picker, legend, moreBtn, restoreFocus } = D;
  if (picker.hidden) {
    return;
  }
  picker.hidden = true;
  legend.classList.remove("behind");
  moreBtn.setAttribute("aria-expanded", "false");
  if (restore && restoreFocus && document.contains(restoreFocus)) {
    restoreFocus.focus();
  } else if (restore) {
    moreBtn.focus();
  }
}

function pick(D, id, fromPicker) {
  const lens = id ? D.byId.get(id) || null : null;
  if (lens && fromPicker && !D.recent.includes(lens.id)) {
    D.recent = [lens.id, ...D.recent].slice(0, 3);
    saveRecent(D.recent);
  }
  D.opts.onPick(lens);
}

/** Clicks on the quick row and the picker, outside clicks and arrow keys in the picker. */
export function wirePicker(D) {
  const { quick, picker, moreBtn } = D;
  quick.onclick = (e) => {
    const b = e.target.closest("button[data-id]");
    if (b) {
      pick(D, b.dataset.id, false);
    }
  };
  picker.onclick = (e) => {
    if (e.target.closest(".lp-close")) {
      return closePicker(D);
    }
    if (e.target.closest(".lp-why")) {
      closePicker(D, false);
      return D.opts.onPedia?.("lens-omitted"); // the reasons, not the top of the Lenses page
    }
    const b = e.target.closest("button[data-id]");
    if (!b) {
      return;
    }
    pick(D, b.dataset.id, true);
    closePicker(D);
  };
  moreBtn.onclick = () => (picker.hidden ? openPicker(D) : closePicker(D));
  document.addEventListener("pointerdown", (e) => {
    if (!picker.hidden && !picker.contains(e.target) && !moreBtn.contains(e.target)) {
      closePicker(D, false);
    }
  });
  picker.addEventListener("keydown", (e) => {
    const tiles = [...picker.querySelectorAll(".lp-tile")];
    const i = tiles.indexOf(document.activeElement);
    if (i < 0) {
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      tiles[(i + step + tiles.length) % tiles.length].focus();
    }
  });
}

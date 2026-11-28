// The top bar: button icons, search, the toast, the dock host (app.ui) and the national reports
// under the top-bar stats.
import { icon } from "../ui/icon.js";
import { initSearch } from "../app/search.js";
import { createUi } from "../app/api.js";
import { initYieldReports } from "../ui/yieldReport.js";
import { onDocksChanged } from "./framing.js";
import { setLens } from "./lens.js";
import { selectCity, selectProvince } from "./selection.js";

function setBtn(id, html) {
  const b = document.getElementById(id);
  if (b) {
    b.innerHTML = html;
  }
  return b;
}

export function initTopbar(c) {
  setBtn("btn-share", `${icon("share", "🔗", { size: 15 })}<span class="lbl">Share</span>`);
  setBtn("btn-help", icon("help", "?", { size: 15 }));
  setBtn("btn-pedia", `${icon("pedia", "📖", { size: 16 })}<span class="lbl">Almanac</span>`);
  const searchIc = document.querySelector(".search-ic");
  if (searchIc) {
    searchIc.innerHTML = icon("search", "🔍", { size: 14 });
  }
  document.querySelector(".search-kbd")?.setAttribute("title", "Press / or Ctrl K to search");

  c.search = initSearch({
    cities: c.cities,
    provinces: c.w.raw.provinces.map((s, i) => ({
      name: c.provinces?.[i]?.name || s.name, abbr: s.abbr, postal: s.postal,
      population: c.provinces?.[i]?.population, territory: !!c.provinces?.[i]?.territory,
    })),
    onPick(r) {
      if (r.kind === "city") {
        selectCity(c, r.city, { fly: true });
      } else {
        selectProvince(c, r.index, { fly: true });
      }
    },
  });

  const toastEl = document.getElementById("toast");
  let toastTimer = 0;
  c.toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.hidden = true), 1800);
  };
  c.ui = createUi(c.app, {
    toast: c.toast,
    // A dock opened, closed or changed width: the usable map area changed.
    onLayout: () => {
      onDocksChanged(c);
      c.requestDraw();
      c.events.emit("resize", { w: c.cam.w, h: c.cam.h, dpr: c.dpr, docks: true });
    },
  });
}

function focusPanel() {
  const p = document.getElementById("city-panel");
  if (!p || p.hidden) {
    return;
  }
  if (!p.hasAttribute("tabindex")) {
    p.tabIndex = -1;
  }
  p.focus({ preventScroll: true });
}

// National reports under the top-bar stats; then the Help and Almanac buttons.
export function initReports(c) {
  c.reports = initYieldReports({
    nation: c.nation, provinces: c.provinces, cities: c.cities,
    lenses: c.lensFile.lenses, lensVintage: c.lensFile.vintage,
    // A row picked from a report opens the place's panel; keyboard focus follows it there.
    onProvince: (idx) => {
      selectProvince(c, idx, { fly: true });
      focusPanel();
    },
    onCity: (city) => {
      selectCity(c, city, { fly: true });
      focusPanel();
    },
    onLens: (id) => {
      const lens = c.lensById.get(id);
      if (!lens) {
        return;
      }
      if (lens !== c.state.lens) {
        setLens(c, lens);
      }
      c.dock.remember(lens.id);
    },
  });
  document.getElementById("btn-help").onclick = () => c.help.toggle();
  document.getElementById("btn-pedia").onclick = () => c.pedia.open();
}

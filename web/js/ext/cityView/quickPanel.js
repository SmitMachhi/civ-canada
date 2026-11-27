// The quick city panel (search, reports, province lists) stays; the City View adds an "Open City
// View" button to it, and a line under its industry list that opens the Districts tab. While the
// City View is open it replaces the quick panel.
import { icon } from "../../ui/icon.js";
import { MODE, openCityView, show } from "./view.js";

export function addOpenButton(V, city) {
  const panel = V.app.panels.element;
  const head = panel?.querySelector(".cp-head");
  if (!head || head.querySelector(".cv-open")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "cv-open";
  b.innerHTML = `<span class="cv-open-ic" aria-hidden="true">${icon("layers", "▦", { size: 15 })}`
    + `</span><span>Open City View</span><span class="cv-open-go" aria-hidden="true">›</span>`;
  b.title = `Open ${city.name} in the City View: the city on the map, citizens, economy, `
    + "workforce, resources and peers";
  b.onclick = () => openCityView(V, city);
  head.appendChild(b);
  addDistrictsLink(V, panel, city);
}

// The quick panel's industry list (labour force by sector) is not the City View's Districts
// (employed residents by detailed industry, concentrated against Canada). A line under it says so
// and opens the Districts tab.
function addDistrictsLink(V, panel, city) {
  const sec = [...panel.querySelectorAll(".cp-section")]
    .find((s) => /where (people|residents) work/i.test(s.querySelector("h3")?.textContent || ""));
  if (!sec || sec.querySelector(".cv-plink")) return;
  const p = document.createElement("p");
  p.className = "cv-plink";
  p.innerHTML = "These are the labour force's industry sectors. The city's specialised districts, "
    + "from employed residents by detailed industry, are in the City View. "
    + `<button type="button">Districts ›</button>`;
  p.querySelector("button").onclick = () => openCityView(V, city, { section: "districts" });
  sec.appendChild(p);
}

export function installQuickPanel(V) {
  const { app, origCityPanel } = V;
  app.panels.city = (city, ctx) => {
    V.lastCtx = ctx;
    if (app.mode === MODE) {
      app.panels.close(); // the City View replaces the quick panel while it is open
      show(V, city);
      return;
    }
    origCityPanel(city, ctx);
    addOpenButton(V, city);
  };
}

// The quick panel's callbacks, for when it was opened before this extension installed (a #city=
// link).
export const fallbackCtx = (app) => ({
  w: app.w, nation: app.data.nation, provinces: app.data.provinces, cities: app.data.cities,
  onClose: () => app.clearSelection(),
  onPedia: () => app.pedia?.open?.("Yields"),
  onProvince: (idx) => app.selectProvince(idx, { fly: true }),
  onCity: (c) => app.selectCity(c, { fly: true }),
});

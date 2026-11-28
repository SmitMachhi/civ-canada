// Map switches in the lens dock: the Resources toggle, the minimap toggle and the "Map" menu of
// layer switches (app.ui.addMapToggle), kept in the hash (layers=).
import { icon } from "../ui/icon.js";
import { createMapToggles } from "../app/api.js";
import { authorDock } from "../app/author.js";

function initResourcesButton(c) {
  const { state } = c;
  const resBtn = document.getElementById("btn-res");
  if (!resBtn) {
    return resBtn;
  }
  resBtn.hidden = !c.w.resources;
  resBtn.innerHTML = `${icon("resources", "⛏️", { size: 15 })}<span>Resources</span>`;
  const sync = () => {
    resBtn.classList.toggle("active", state.showResources);
    resBtn.setAttribute("aria-pressed", String(state.showResources));
  };
  resBtn.onclick = () => {
    state.showResources = !state.showResources;
    sync();
    c.requestDraw();
  };
  sync();
  return resBtn;
}

function initMinimapButton(c) {
  const mmBtn = document.getElementById("btn-minimap");
  if (!mmBtn) {
    return;
  }
  mmBtn.innerHTML = icon("terrain", "🗺️", { size: 18 });
  mmBtn.onclick = () => {
    const on = !document.body.classList.contains("minimap-on");
    document.body.classList.toggle("minimap-on", on);
    mmBtn.setAttribute("aria-pressed", String(on));
    mmBtn.setAttribute("aria-label", on ? "Hide the minimap" : "Show the minimap");
    c.minimap.draw();
  };
}

// The author's GitHub and X icons open the dock, before the Resources toggle.
function initAuthorLinks() {
  const dock = document.getElementById("lens-dock");
  if (dock) {
    dock.insertAdjacentHTML("afterbegin", authorDock());
  }
}

export function initMapButtons(c) {
  initAuthorLinks();
  c.resBtn = initResourcesButton(c);
  initMinimapButton(c);
  const { url, ui } = c;
  c.mapToggles = createMapToggles({
    dock: document.getElementById("lens-dock"), after: c.resBtn,
    area: document.getElementById("lens-area"),
    hash: { register: url.register, update: url.schedule, value: url.value },
    onChange: () => c.requestDraw(),
  });
  ui.addMapToggle = c.mapToggles.add;
  ui.mapToggles = c.mapToggles.list;
  ui.setMapToggle = c.mapToggles.set;
}

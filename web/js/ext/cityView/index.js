// City View: a Civ-style city screen as an app mode ("city").
//
//   * Clicking a city on the map opens it directly; the quick city panel (search, reports, province
//     lists) gets an "Open City View" button. Esc or the ✕ leaves it and flies back to the camera
//     from before.
//   * URL: #city=<id>&view=city round-trips (the "view" hash key); Back leaves the view.
//   * Map: the city footprint is outlined in its province colour with a glow, the rest is dimmed;
//     each hex shows estimated residents and its main land use; the city's resource sites are
//     labelled; its real districts (districts.json, 2021 Census, with its Encampment) stand on
//     nearby hexes at schematic positions.
//   * Screen: a right-hand dock (a bottom sheet on phones), see screen.js.
//   * Banners: zoomed in, the banners that show their yield row also carry the city-type badge
//     (districts.json), handed to render/banners.js as app.state.cityBadges; districts.json loads
//     the first time the map is zoomed in that far (or a City View opens).
//
// The view's state is one object, V (view.js), that the modules below share:
//   view.js (showing a city), quickPanel.js, legend.js, swipe.js, mode.js (the app mode, clicks,
//   the URL), badges.js (city-type badges on the banners).
import { createMapLayer } from "./mapLayer.js";
import { createBannerFocus } from "./bannerFocus.js";
import { addOpenButton, installQuickPanel } from "./quickPanel.js";
import { readLegendOpen } from "./legend.js";
import { registerCityMode } from "./mode.js";
import { installBadges } from "./badges.js";
import { MODE, leave, openCityView } from "./view.js";
import { dockWidth } from "./dockSize.js";

const CSS_HREF = new URL("../../../css/cityview.css", import.meta.url).href;

// The stylesheet, injected once; resolves when it has loaded (or after a short timeout), so a City
// View opened from a link on page load never shows unstyled.
function injectCss() {
  if (document.getElementById("cityview-css")) {
    return Promise.resolve();
  }
  const l = document.createElement("link");
  l.id = "cityview-css";
  l.rel = "stylesheet";
  l.href = CSS_HREF;
  const done = new Promise((resolve) => {
    l.onload = l.onerror = () => resolve();
    setTimeout(resolve, 1500);
  });
  document.head.appendChild(l);
  return done;
}

// A dock-width change on resize (desktop) keeps the dock proportionate.
function watchResize(V) {
  const { app, cv } = V;
  let rz = 0;
  addEventListener("resize", () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (app.mode === MODE && cv.dock && !app.isMobile()) {
        app.ui.dock("right", { width: dockWidth(), label: `City View: ${cv.city?.name || ""}` });
      }
    }, 150);
  });
}

export async function install(app) {
  await injectCss();
  const banners = createBannerFocus(app);
  const layer = createMapLayer(app, { focusRect: banners.focusRect });
  const V = {
    app, layer, banners, origCityPanel: app.panels.city, lastCtx: null, legendOpen: null,
    hoverCity: null, tipObserver: null,
    cv: {
      city: null, model: null, dock: null, legend: null, highlight: null,
      pinned: -1, prevCam: null, fromPreview: false, restoreCam: true, exiting: false,
      resForced: false, timer: 0,
    },
  };
  installQuickPanel(V);
  V.legendOpen = readLegendOpen();
  registerCityMode(V);
  watchResize(V);

  // If the quick panel is already showing a city (a #city= link opened before we installed), add
  // the button.
  const panel = app.panels.element;
  if (app.state.selectedCity && panel && !panel.hidden && panel.dataset.kind === "city") {
    addOpenButton(V, app.state.selectedCity);
  }
  installBadges(app);

  app.cityView = {
    open: (city, opts = {}) => openCityView(V, city, opts), close: () => leave(V, true),
    get city() { return V.cv.city; }, get model() { return V.cv.model; },
  };
}

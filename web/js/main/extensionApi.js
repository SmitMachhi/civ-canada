// The extension API: the `app` object handed to ext/*/install(app) and exposed as window.__app.
// See app/api.js and docs/DATA_CONTRACTS.md "Browser extension API"; names here are a stable
// contract with the extensions in ext/.
import { provinceIndex } from "../world.js";
import { Z as LAYER_Z } from "../render/map.js";
import { invalidateHighlight, highlightBounds } from "../render/overlays.js";
import { openCityPanel, closeCityPanel } from "../ui/cityPanel.js";
import { openProvincePanel } from "../ui/provincePanel.js";
import { createDataLoader } from "./data.js";
import { scheduleWarm } from "./warm.js";
import { fitBounds, flyToVisible, isMobile, visibleArea } from "./framing.js";
import { homeView } from "./home.js";
import { setLens, setBand } from "./lens.js";
import { selectCity, selectProvince, clearSelection } from "./selection.js";
import { cellAt, hitCity, hitLayer, hitResource } from "./hover.js";

function registerStaticLayer(c, l) {
  if (!l || !l.id || typeof l.draw !== "function") {
    throw new Error("registerStaticLayer({id, z, draw(ctx, vp, w, o)})");
  }
  const { staticLayers } = c;
  const k = staticLayers.findIndex((x) => x.id === l.id);
  if (k >= 0) {
    staticLayers.splice(k, 1);
  }
  staticLayers.push(l);
  staticLayers.sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  c.cache.key = null;
  scheduleWarm(c);
  c.requestDraw();
  return () => unregisterStaticLayer(c, l);
}

function unregisterStaticLayer(c, idOrLayer) {
  const k = c.staticLayers.findIndex((x) => x === idOrLayer || x.id === idOrLayer);
  if (k < 0) {
    return false;
  }
  c.staticLayers.splice(k, 1);
  c.cache.key = null;
  c.requestDraw();
  return true;
}

function registerOverlay(c, app, overlays, o) {
  if (!o || typeof o.draw !== "function") {
    throw new Error("registerOverlay({id, z, space, draw})");
  }
  const k = overlays.findIndex((x) => x.id === o.id && o.id != null);
  if (k >= 0) {
    overlays.splice(k, 1);
  }
  overlays.push(o);
  overlays.sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  c.requestDraw();
  return () => app.unregisterOverlay(o.id ?? o);
}

// Data, and drawing: overlays (per frame) and static layers (drawn into the cached map; see
// render/map.js Z for the slots).
function drawingApi(c) {
  const { app, overlays, state, w } = c;
  const loadData = createDataLoader(app, c.events);
  return {
    // data. Optional files arrive via loadData(name) (and the "data" event).
    data: {
      world: c.world, cities: c.cities, provinces: c.provinces, nation: c.nation,
      lenses: c.lensFile, resources: c.resources, sources: c.sources || [], divisions: null,
      estimates: c.estimates, landmarks: c.landmarks,
    },
    loadData,
    loadDivisions: () => loadData("divisions"),
    w, cam: c.cam, state, cityById: c.cityById, lensById: c.lensById,
    requestDraw: c.requestDraw,
    invalidate() { c.cache.key = null; invalidateHighlight(); c.requestDraw(); },
    registerOverlay(o) {
      return registerOverlay(c, app, overlays, o);
    },
    unregisterOverlay(idOrOverlay) {
      const k = overlays.findIndex((x) => x === idOrOverlay || x.id === idOrOverlay);
      if (k >= 0) {
        overlays.splice(k, 1);
      }
      c.requestDraw();
    },
    registerStaticLayer: (l) => registerStaticLayer(c, l),
    unregisterStaticLayer: (idOrLayer) => unregisterStaticLayer(c, idOrLayer),
    staticLayers: () => [...c.staticLayers],
    layerZ: LAYER_Z,
    hitLayer: (mx, my) => {
      const h = hitLayer(c, mx, my);
      return h ? { layer: h.layer.id, item: h.item } : null;
    },
    setHighlight(h) { state.highlight = h || null; c.requestDraw(); },
    highlightBounds: (h = state.highlight) => highlightBounds(w, h),
    setResourceFilter(f) { state.resourceFilter = f || null; c.requestDraw(); },
    setShowResources(on) {
      if (!!on !== state.showResources && w.resources) {
        c.resBtn?.click();
      }
    },
  };
}

// Selection, lenses, camera and hit testing (screen css px).
function viewApi(c) {
  const { cam } = c;
  return {
    selectCity(city, { fly = true } = {}) {
      if (typeof city === "string") {
        city = c.cityById.get(city) || null;
      }
      return city ? selectCity(c, city, { fly }) : clearSelection(c);
    },
    selectProvince(ref, { fly = true } = {}) {
      const idx = provinceIndex(c.w, ref);
      return idx >= 0 ? selectProvince(c, idx, { fly }) : clearSelection(c);
    },
    clearSelection: () => clearSelection(c),
    setLens(ref) {
      let lens = ref;
      if (ref == null) {
        lens = null;
      } else if (typeof ref === "string") {
        lens = c.lensById.get(ref) || null;
      }
      if (lens !== c.state.lens) {
        setLens(c, lens);
      }
      // A mode's own lens (an advisor colouring the map) shows on the lens button but does not
      // take a quick slot.
      if (lens && !c.modes.mode) {
        c.dock.remember(lens.id);
      }
    },
    setBand: (band) => setBand(c, band),
    flyTo(x, y, scale = cam.scale, ms = 750) { flyToVisible(c, x, y, scale, ms); },
    fitBounds: (x0, y0, x1, y1, opts) => fitBounds(c, x0, y0, x1, y1, opts),
    home() {
      const h = homeView(c);
      cam.flyTo(h.x, h.y, h.s, 750);
      c.userMoved = false;
      c.requestDraw();
    },
    visibleArea: () => visibleArea(c),
    isMobile,
    cellAt: (mx, my) => cellAt(c, mx, my),
    hitResource: (mx, my) => hitResource(c, mx, my),
    hitCity: (mx, my) => hitCity(c, mx, my) || null,
  };
}

// Events, modes, the URL, DOM hosts and the built-in modules.
function hostApi(c) {
  const { events, modes, url, perf } = c;
  return {
    on: events.on, off: events.off, emit: events.emit,
    registerMode: modes.registerMode,
    setMode: modes.setMode,
    hasMode: modes.hasMode,
    hash: {
      register: url.register, update: url.schedule, soon: url.soon, flush: url.flush,
      value: url.value,
    },
    // DOM hosts; panels can be replaced by an extension (e.g. the City view)
    ui: c.ui,
    panels: {
      city: openCityPanel, province: openProvincePanel, close: closeCityPanel, element: c.panelEl,
    },
    // the built-in modules, for poking at things from the console
    search: c.search, share: c.share, help: c.help, lensDock: c.dock, reports: c.reports,
    pedia: c.pedia, minimap: c.minimap, shareInfo: c.shareInfo, url, perf,
    stats() {
      const avg = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0);
      return {
        staticAvg: avg(perf.static), staticLast: perf.static.at(-1),
        frameAvg: avg(perf.frame), frameLast: perf.frame.at(-1),
      };
    },
  };
}

export function installExtensionApi(c) {
  const { app, modes } = c;
  Object.assign(app, drawingApi(c), viewApi(c), hostApi(c));
  Object.defineProperties(app, {
    mode: { get: () => modes.mode, enumerable: true }, // name of the active mode or null
    modeParams: { get: () => modes.modeParams, enumerable: true },
  });
  window.__app = app;
  c.loadData = app.loadData;
}

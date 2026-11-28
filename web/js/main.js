// Entry point: loads the core data, builds the shared map context `c` and wires the parts in
// web/js/main/ (one idea each) in a fixed order, then shows the home view and loads extensions.
// `c` holds what several parts share: the data, the camera, the `state` object render/* reads,
// the cached static map and the input flags (userMoved, dockFramed, gestureZoom, dpr, hits).
import { Camera } from "./camera.js";
import { prepareWorld } from "./world.js";
import { renderTopbar } from "./ui/topbar.js";
import { hideTooltip } from "./ui/tooltip.js";
import { installSheetSwipe } from "./ui/panelSheet.js";
import { initPedia } from "./ui/pedia.js";
import { Minimap } from "./ui/minimap.js";
import { createEmitter, createModes } from "./app/api.js";
import { installExtensions } from "./ext/index.js";
import { initHelp } from "./app/help.js";
import { loadCoreData, kickEagerData } from "./main/data.js";
import { createMapCache } from "./main/mapCache.js";
import { createWarm } from "./main/warm.js";
import { requestDraw } from "./main/frame.js";
import { landBox, resize } from "./main/home.js";
import { NO_DOCKS } from "./main/framing.js";
import { ensureLensValues, initLens, lensFailed, setLens } from "./main/lens.js";
import { clearSelection } from "./main/selection.js";
import { createUrl } from "./main/url.js";
import { initTopbar, initReports } from "./main/topbar.js";
import { initShareMap } from "./main/shareMap.js";
import { initMapButtons } from "./main/mapButtons.js";
import { installPointer } from "./main/pointer.js";
import { installKeyboard } from "./main/keyboard.js";
import { installExtensionApi } from "./main/extensionApi.js";
import { initEstimates } from "./ui/estimate.js";
import { setCitySignatures } from "./render/art/city.js";
import { initWhy } from "./ui/whyMark.js";

// render/snapshot.js draws a whole view into any canvas; optional, with a local fallback.
const snapshotModule = import("./render/snapshot.js").catch(() => null);

function createContext(data) {
  const [world, cities, nation, lenses, sources, provincesData, resources, estimates,
    landmarks] = data;
  setCitySignatures(landmarks?.signatures);
  const lensFile = lenses && Array.isArray(lenses.lenses)
    ? lenses : { vintage: "", groups: [], lenses: [] };
  const w = prepareWorld(world, cities, { resources });
  const state = {
    cities, lens: null, band: null, hoverCell: -1, selectedCity: null, selectedProvince: null,
    showResources: !!w.resources,
    // {cells?, cities?, provinces?, resources?, dimOthers?, color?} (render/overlays.js)
    highlight: null,
    resourceFilter: null, // {types?: Set<typeId>, minValue?: number}
  };
  return {
    world, cities, nation, lensFile, sources, resources, estimates, w, state, landmarks,
    provinces: Array.isArray(provincesData) ? provincesData : null,
    lensById: new Map(lensFile.lenses.map((l) => [l.id, l])),
    cityById: new Map(cities.map((x) => [x.id, x])),
    overlays: [], // app.registerOverlay(), sorted by z
    staticLayers: [], // app.registerStaticLayer(), sorted by z (stable): drawn in the cached map
    events: createEmitter(),
    panelEl: document.getElementById("city-panel"),
    // The extension API object; filled in by main/extensionApi.js before anything runs against it.
    app: {},
    ui: null,
    held: new Set(), // keys held down for panning
    pointers: new Map(), // pointerId -> {x, y}
    input: { drag: null, pinch: null, lastTap: null, pendingTap: 0 },
    lastHover: { cell: -1, city: null, resource: null, layer: null, item: null },
    cameraEmit: { at: 0, timer: 0 },
    lastDocks: NO_DOCKS,
    provinceBoxes: new Map(),
    lastSelSig: "",
  };
}

// The canvas, the camera, the frame flags and the panels that exist before any input.
function initView(c) {
  c.canvas = document.getElementById("map");
  c.ctx = c.canvas.getContext("2d");
  c.cam = new Camera(c.world.width, c.world.height);
  Object.assign(c, {
    dpr: 1, hits: [], queued: false,
    userMoved: false,
    gestureZoom: false, // a two-finger pinch is in progress: blit the scaled cache, render at end
    dockFramed: false, // the camera was framed for open docks and the user has not moved it since
    lastFrame: 0, animTimer: 0, lastCamSig: "", lastUrlCamSig: "",
    perf: { static: [], frame: [], warm: [] }, // ms per static render / frame / warm-up strip
  });
  c.minimap = new Minimap(document.getElementById("minimap"), c.w, c.cam, (x, y) => {
    c.userMoved = true;
    c.cam.centerOn(x, y);
    c.requestDraw();
    c.url.schedule();
  });
  c.pedia = initPedia({
    world: c.world, nation: c.nation, lenses: c.lensFile, sources: c.sources || [], w: c.w,
    resources: c.resources, provinces: c.provinces, landmarks: c.landmarks,
  });
  c.help = initHelp();
  Object.assign(c, createMapCache());
  c.warm = createWarm();
  c.landBox = landBox(c.w, c.world);
}

async function main() {
  const c = createContext(await loadCoreData());
  initEstimates(c.estimates, c.sources);
  initWhy();
  c.requestDraw = () => requestDraw(c);
  c.modes = createModes(c.app);
  c.events.on("mode", () => hideTooltip()); // a stale tooltip must not float over a mode's panels
  c.snapshot = await snapshotModule;
  initView(c);
  initLens(c);
  installSheetSwipe(() => clearSelection(c));
  c.url = createUrl(c);
  initTopbar(c);
  initShareMap(c);
  initReports(c);
  initMapButtons(c);
  installPointer(c);
  installKeyboard(c);
  installExtensionApi(c);

  renderTopbar(c.nation);
  resize(c);
  setLens(c, null);
  c.dock.render(null, null);
  // A lens named in the link is drawn in the first frame, so its values load before it; so does
  // density on a City View link (its residents per hex read it).
  const hash = new URLSearchParams(location.hash.slice(1));
  const first = [c.lensById.get(hash.get("lens")),
    hash.get("view") === "city" && c.lensById.get("density")].filter(Boolean);
  await Promise.all(first.map((l) => ensureLensValues(c, l).catch((err) => lensFailed(c, l, err))));
  c.url.applyCurrent(true); // after the home fit, so "at" zoom is relative to it
  document.getElementById("loading").remove();
  kickEagerData(c.loadData);
  // Extensions load after the first frame is on its way; a missing extension folder is fine.
  installExtensions(c.app);
}

main().catch((err) => {
  console.error(err);
  const el = document.getElementById("loading");
  if (!el) {
    return;
  }
  el.classList.add("error");
  // The pipeline hint is for whoever runs the site locally, not for public visitors.
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  el.textContent = `Could not load the map data (${err.message}). `
    + (local ? `Run "uv run python -m pipeline all" and serve web/ over HTTP.` : "Try reloading.");
});

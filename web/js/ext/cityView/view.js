// Showing a city in the City View: the model, the dock, the highlight, the legend, the camera and
// the border animation. V is the view's shared state (index.js):
//   {app, layer, banners, origCityPanel, lastCtx, legendOpen, hoverCity, tipObserver,
//    cv: {city, model, dock, legend, highlight, pinned, prevCam, fromPreview, restoreCam, exiting,
//         resForced, timer, section}}
import { buildModel, placeDistricts } from "./model.js";
import { render, goToSection } from "./screen.js";
import { updateLegend } from "./legend.js";
import { installSwipe } from "./swipe.js";

export const MODE = "city";

// opts.section (citizens, districts, economy, workforce, resources, compare) scrolls the dock to
// that section.
export function openCityView(V, city, opts = {}) {
  const { app, cv } = V;
  if (!city) {
    return;
  }
  cv.section = opts.section || null;
  if (app.mode === MODE) {
    app.selectCity(city, { fly: false });
  } else {
    app.setMode(MODE, { id: city.id });
  }
}

export function leave(V, restoreCam) {
  const { app } = V;
  if (app.mode !== MODE) {
    return;
  }
  V.cv.restoreCam = restoreCam;
  app.setMode(null);
}

export function dockWidth() {
  const w = innerWidth;
  if (w >= 1500) {
    return 470;
  }
  if (w >= 1100) {
    return 430;
  }
  return Math.max(340, Math.round(w * 0.42));
}

function handlers(V, m) {
  const { app, cv, layer } = V;
  return {
    onClose: () => leave(V, true),
    onProvince: (idx) => { leave(V, false); app.selectProvince(idx, { fly: true }); },
    onPeer: (id) => openCityView(V, app.cityById.get(id)),
    onSite: (s) => flyToSite(V, s),
    onSiteHover: (s) => layer.focus(s ? s.item.cell ?? -1 : cv.pinned),
    onPedia: () => app.pedia?.open?.("Yields"),
    loadData: (name) => app.loadData(name),
    onDistricts: (list) => {
      if (cv.model !== m) {
        return;
      }
      placeDistricts(m, list);
      app.requestDraw();
    },
  };
}

// Residents per hex read the density lens, which loads on demand: once its values arrive the
// open view is built again, dock and all.
function loadDensity(V, city) {
  const { app, cv } = V;
  if (app.data["lenses/density"] !== undefined) {
    return;
  }
  app.loadData("lenses/density").then(() => {
    if (cv.city === city && cv.dock && !cv.dock.hidden) {
      show(V, city, { fit: false, fresh: true });
    }
  });
}

// Where the dock opens: the section a link asked for (Districts ›), held through the refresh that
// re-renders the dock when the density values arrive; else, on that refresh, the same scroll.
function place(cv, fresh, keepTop) {
  if (!fresh) {
    cv.jump = cv.section ? { id: cv.section, until: performance.now() + 4000 } : null;
  }
  cv.section = null;
  if (cv.jump && performance.now() < cv.jump.until) {
    goToSection(cv.dock, cv.jump.id);
  } else if (keepTop) {
    cv.dock.scrollTop = keepTop;
  }
}

export function show(V, city, { fit = true, fresh = false } = {}) {
  const { app, cv, layer, banners } = V;
  if (!city) {
    return;
  }
  loadDensity(V, city);
  const same = !fresh && cv.city === city && cv.dock && !cv.dock.hidden;
  cv.city = city;
  const m = buildModel(app, city);
  m.cityList = app.data.cities;
  m.landColor = layer.landColor;
  cv.model = m;
  layer.set(m); // a new model restarts the border animation
  banners.set(m);
  cv.pinned = -1;
  layer.focus(-1);

  const keepTop = fresh ? cv.dock?.scrollTop || 0 : 0;
  cv.dock = app.ui.dock("right", { width: dockWidth(), label: `City View: ${city.name}` });
  if (!same) {
    render(cv.dock, m, handlers(V, m));
    installSwipe(cv.dock, app, () => leave(V, true));
  }
  if (!same || cv.section) {
    place(cv, fresh, keepTop);
  }

  highlightCity(app, cv, m);
  updateLegend(V, m);
  // After the caller's own camera move (main.js selectCity(…, {fly: true}) flies to the city right
  // after calling the panel), so the metro framing wins.
  if (fit) {
    queueMicrotask(() => {
      if (cv.model === m) {
        fitMetro(app, m);
      }
    });
  }
  app.hash.update();
  app.requestDraw();
  if (!cv.timer) {
    startAnim(V);
  }
  if (!same) {
    requestAnimationFrame(() => cv.dock?.querySelector(".cv-name")?.focus({ preventScroll: true }));
  }
}

// The city's footprint and sites stand out of the dimmed map, in its province's colour.
function highlightCity(app, cv, m) {
  cv.highlight = {
    cells: new Set(m.footprint),
    resources: new Set(m.sites.map((s) => s.index)),
    dimOthers: true,
    color: `rgb(${m.provinceRGB.map((v) => v | 0).join(",")})`,
  };
  app.setHighlight(cv.highlight);
}

function fitMetro(app, m) {
  const b = m.bbox;
  if (!b) {
    return;
  }
  const R = app.w.grid.R;
  const mobile = app.isMobile();
  // Room for the city banner above, the lens dock below and the legend at the top left.
  app.fitBounds(b.x0, b.y0, b.x1, b.y1, {
    padTop: mobile ? 72 : 84, padBottom: mobile ? 16 : 86, padLeft: mobile ? 16 : 60,
    padRight: mobile ? 16 : 40, maxScale: 90 / R, ms: 850,
  });
}

function flyToSite(V, s) {
  const { app, cv, layer } = V;
  const it = s.item;
  const g = app.w.grid;
  const x = it.cell != null ? g.cx(it.cell) : it.x, y = it.cell != null ? g.cy(it.cell) : it.y;
  app.flyTo(x, y, Math.max(app.cam.scale, 70 / g.R), 700);
  cv.pinned = it.cell ?? -1;
  layer.focus(cv.pinned);
}

// The border's glow and marching line: the layer settles on a still frame a few seconds after a
// city opens; draw that frame, then stop.
export function startAnim(V) {
  const { app, cv, layer } = V;
  stopAnim(V);
  if (!layer.animates()) {
    return;
  }
  cv.timer = setInterval(() => {
    if (!document.hidden) {
      app.requestDraw();
    }
    if (!layer.animates()) {
      stopAnim(V);
    }
  }, 40);
}

export function stopAnim(V) {
  clearInterval(V.cv.timer);
  V.cv.timer = 0;
}

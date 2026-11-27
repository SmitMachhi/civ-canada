// The City View as an app mode: entering and leaving it, the hover tooltip's line, map clicks, a
// selection elsewhere and the URL (#city=<id>&view=city). V: the shared state (view.js).
import { MODE, openCityView, show, startAnim, stopAnim } from "./view.js";
import { addOpenButton, fallbackCtx } from "./quickPanel.js";

function enter(V, p) {
  const { app, cv } = V;
  const city = (p?.id && app.cityById.get(String(p.id))) || app.state.selectedCity;
  if (!city) {
    queueMicrotask(() => app.mode === MODE && app.setMode(null));
    return;
  }
  cv.prevCam = { x: app.cam.x, y: app.cam.y, scale: app.cam.scale };
  cv.fromPreview = app.state.selectedCity === city && !!app.panels.element
    && !app.panels.element.hidden;
  cv.restoreCam = true;
  cv.city = null;
  document.body.classList.add("cv-on");
  if (app.w.resources && !app.state.showResources) {
    cv.resForced = true;
    app.setShowResources(true);
  }
  // selectCity → app.panels.city → show()
  if (app.state.selectedCity !== city) app.selectCity(city, { fly: false });
  else {
    app.panels.close();
    show(V, city);
  }
  startAnim(V);
  const tip = document.getElementById("tooltip");
  if (tip) V.tipObserver.observe(tip, { childList: true, subtree: true, characterData: true });
}

function clearView(V) {
  const { app, cv } = V;
  stopAnim(V);
  cv.city = null;
  cv.model = null;
  V.layer.set(null);
  V.banners.set(null);
  V.tipObserver.disconnect();
  if (cv.dock) {
    cv.dock.classList.remove("cv-dock");
    cv.dock.onscroll = null;
    cv.dock.style.transform = "";
  }
  app.ui.undock("right");
  cv.dock = null;
  cv.legend?.remove();
  cv.legend = null;
  document.body.classList.remove("cv-on");
  if (app.state.highlight === cv.highlight) app.setHighlight(null);
  cv.highlight = null;
}

function exit(V) {
  const { app, cv, origCityPanel } = V;
  cv.exiting = true;
  try {
    const city = cv.city;
    clearView(V);
    if (cv.resForced) {
      cv.resForced = false;
      if (app.state.showResources) app.setShowResources(false);
    }
    if (cv.restoreCam && cv.prevCam) {
      const p = cv.prevCam;
      app.cam.flyTo(p.x, p.y, p.scale, 700);
      app.requestDraw();
    }
    cv.prevCam = null;
    // Back to where we came from: the quick panel if it was open, else nothing selected.
    if (city && app.state.selectedCity === city) {
      if (cv.fromPreview) {
        origCityPanel(city, V.lastCtx || fallbackCtx(app));
        addOpenButton(V, city);
      } else app.clearSelection();
    }
  } finally {
    cv.exiting = false;
  }
}

// The hover tooltip says "Click to open the city"; inside the City View that is wrong for the open
// city (it is already open: the line goes) and for its neighbours (a click switches the view). The
// tooltip belongs to the core, so this rewrites its line after the core has drawn it.
function rewriteTip(V) {
  const { app, cv } = V;
  if (app.mode !== MODE || !cv.city) return;
  const tip = document.getElementById("tooltip");
  if (!tip) return;
  for (const s of tip.querySelectorAll("span.muted")) {
    if (s.textContent !== "Click to open the city") continue;
    if (V.hoverCity === cv.city) {
      const br = s.previousSibling;
      if (br && br.nodeName === "BR") br.remove();
      s.remove();
    } else {
      s.textContent = "Click to open its City View";
    }
  }
}

// Map clicks: a city opens (or switches) the City View; inside the metro clicks stay in it; a click
// outside closes it.
function onMapClick(V, e) {
  const { app, cv, layer } = V;
  if (app.mode && app.mode !== MODE) return false; // another extension's mode owns the clicks
  if (app.mode !== MODE) {
    if (e.city) {
      openCityView(V, e.city);
      return true;
    }
    return false;
  }
  if (e.city) {
    if (e.city !== cv.city) openCityView(V, e.city);
    return true;
  }
  const m = cv.model;
  if (e.resource && m && e.resource.cma === m.city.id) {
    const s = m.sites.find((x) => x.item === e.resource);
    if (s) {
      cv.pinned = s.item.cell ?? -1;
      layer.focus(cv.pinned);
      const row = cv.dock?.querySelector(`[data-site="${m.sites.indexOf(s)}"]`);
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      row?.classList.add("flash");
      setTimeout(() => row?.classList.remove("flash"), 1200);
    }
    return true;
  }
  if (m && m.mask.has(e.cell)) return true;
  // Outside the metro: the click only closes the City View (the camera stays where the user is
  // looking).
  cv.restoreCam = false;
  app.setMode(null);
  return true;
}

// URL: #city=<id>&view=city
function setView(V, v) {
  const { app, cv } = V;
  if (v === "city") {
    const city = app.state.selectedCity;
    if (!city) return;
    if (app.mode !== MODE) app.setMode(MODE, { id: city.id });
    else if (cv.city !== city) show(V, city);
  } else if (app.mode === MODE) {
    cv.restoreCam = false; // the URL's own camera ("at") wins
    app.setMode(null);
  }
}

export function registerCityMode(V) {
  const { app, cv } = V;
  app.on("hover", (h) => { V.hoverCity = h?.city || null; });
  V.tipObserver = new MutationObserver(() => rewriteTip(V));
  app.registerMode(MODE, { enter: (p) => enter(V, p), exit: () => exit(V) });
  // The selection moved elsewhere (a province, nothing, Back in the browser): leave without flying
  // back.
  app.on("select", (sel) => {
    if (app.mode !== MODE || cv.exiting) return;
    if (sel?.kind === "city") return; // app.panels.city already switched the view
    cv.restoreCam = false;
    app.setMode(null);
  });
  app.on("mapclick", (e) => onMapClick(V, e));
  app.hash.register("view", {
    get: () => (app.mode === MODE && cv.city ? "city" : null),
    set: (v) => setView(V, v),
  });
}

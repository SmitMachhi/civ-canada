// Advisors: exploration dashboards docked beside the map, linked both ways with it.
//
//   app mode "advisor", params {id, ...} (id = an advisor id, or none for the council picker)
//   URL hash: #advisor=<id> ("council" for the picker); top-bar button "Advisors"
// The data model (core/data.js) is built once, after divisions.json has loaded.
import { buildData } from "./core/data.js";
import { createLinker } from "./core/link.js";
import { createMapTip } from "./core/bubbles.js";
import { frameNation } from "./core/frame.js";
import { councilSvg } from "./core/emblems.js";
import { byId, ADVISORS } from "./registry.js";
import { councilHtml, dockRoot, markTabs } from "./shell.js";
import { dispose, mountView } from "./host.js";
import { bindMapEvents } from "./mapEvents.js";
import { registerMode } from "./mode.js";

const CSS = ["advisors.css", "advisors-controls.css", "advisors-charts.css", "advisors-table.css"];

function injectCss() {
  for (const f of CSS) {
    if (document.querySelector(`link[data-adv="${f}"]`)) {
      continue;
    }
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.dataset.adv = f;
    l.href = new URL(`../../../css/${f}`, import.meta.url).href;
    document.head.appendChild(l);
  }
}

export function teardownView(st) {
  const a = st.active;
  if (!a) {
    return;
  }
  st.active = null;
  a.api?.destroy?.();
  dispose(a);
  st.link.clear();
  st.tip.hide();
}

function show(st, id, params) {
  const my = ++st.token;
  const { dock, root } = dockRoot(st.app, st.handlers);
  const adv = id ? byId.get(id) : null;
  st.current = adv ? adv.id : "council";
  if (adv) {
    st.lastId = adv.id;
  }
  markTabs(root, adv);
  teardownView(st);
  // Every advisor is national in scope: frame the whole country beside the dock when one opens.
  if (st.current !== st.framedFor) {
    st.framedFor = st.current;
    requestAnimationFrame(() => {
      if (my === st.token && st.app.mode === "advisor") {
        frameNation(st.app);
      }
    });
  }
  const main = root.querySelector(".csl-main");
  main.scrollTop = 0;
  dock.scrollTop = 0;
  if (adv) {
    return mountView(st, adv, main, params);
  }
  main.innerHTML = councilHtml(st.app.data.sources);
  main.querySelectorAll(".csl-card").forEach((c) =>
    c.addEventListener("click", () => st.switchTo(c.dataset.adv)));
}

function topButton(st) {
  const app = st.app;
  const btn = app.ui.addTopButton({ id: "btn-advisors", label: "Advisors",
    title: "Advisors: explore the data behind the map",
    onClick: () => (app.mode === "advisor" ? app.setMode(null)
      : app.setMode("advisor", { id: st.lastId })) });
  if (!btn) {
    return;
  }
  btn.innerHTML = `${councilSvg(16)}<span class="lbl">Advisors</span>`;
  btn.setAttribute("aria-pressed", "false");
  app.on("mode", ({ name }) => btn.setAttribute("aria-pressed", String(name === "advisor")));
}

export function install(app) {
  injectCss();
  const st = { app, data: null, dataP: null, active: null, current: null, lastId: null,
    framedFor: null, prevCam: null, pendingTeardown: false, token: 0,
    link: createLinker(app), tip: createMapTip() };
  st.ensureData = () => (st.dataP ??= app.loadDivisions().catch(() => null)
    .then(() => (st.data = buildData(app))));
  st.switchTo = (id, params = {}) => {
    if (app.mode === "advisor" && (id || "council") === st.current
      && !Object.keys(params).length) {
      return;
    }
    app.setMode("advisor", { ...params, id: id || null });
  };
  st.show = (id, params) => show(st, id, params);
  st.teardown = () => teardownView(st);
  st.handlers = { switchTo: st.switchTo, close: () => app.setMode(null),
    frame: () => st.link.frame() || frameNation(app) };
  topButton(st);
  bindMapEvents(st);
  registerMode(st);
  app.advisors = { list: ADVISORS, open: st.switchTo, get current() {
    return st.current;
  }, data: () => st.data, ensureData: st.ensureData };
}

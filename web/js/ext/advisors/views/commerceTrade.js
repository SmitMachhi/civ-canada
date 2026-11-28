// Commerce: the freight trade routes (CFAF 2017): the route bars filtered by T.st, the filter
// chips, the selected route's detail and the flows that are listed, not drawn.
import { esc, fin } from "../core/util.js";
import { count3, int, money } from "../core/fmt.js";
import { stackedBars } from "../core/bars.js";
import { closeSvg } from "../core/dom.js";
import { section } from "../core/view.js";
import { swatchLegend } from "../core/legends.js";
import { MODE_COLOR, cad, routeKey, value } from "./commerceFmt.js";
import { routeLabel, selectRoute, setMode, setZone } from "./commerceState.js";
import { zoneHighlight } from "./commerceZones.js";
import { modeMix } from "./commerceModes.js";

const MCAD = 1e6;

/** One mode's value: "$X", "withheld" (a suppressed cell) or "none in the table" (no row). */
function modeValue(r, wm, id) {
  if (fin(r.mode_mcad?.[id])) {
    return cad(r.mode_mcad[id]);
  }
  if (wm.has(id)) {
    return "withheld";
  }
  return "none in the table";
}

/** Each mode's value, joined. */
function modeText(t, r) {
  const wm = new Set(r.withheld_modes || []);
  return (t.modes || []).map((m) => `${esc(m.name)} ${modeValue(r, wm, m.id)}`).join(" · ");
}

function routeDetail(T, r) {
  const t = T.trade, top = (t.modes || []).find((m) => m.id === r.top_mode)?.name;
  const n = (v, k) => (fin(v) ? count3(v * k) : "withheld");
  const largest = (r.withheld_modes || []).length ? "largest published mode" : "mostly";
  return `<p class="csl-note"><b>${esc(routeLabel(T, r))}</b>: ${value(r)}, ${n(r.tonnes_k,
    1000)} tonnes, ${n(r.tkm_m, 1e6)} tonne-km, ${count3(r.dist_km)} km apart; ${largest} `
    + `${esc(top || "–")}; largest commodity group: ${esc(t.commodities?.[r.top_commodity]
    || "–")}.<br>By mode: ${modeText(t, r)}. <button type="button" class="csl-mini"
    data-clear-route>Clear</button></p>`;
}

function chips(T, vis) {
  const n = `${int(vis.length)} flow${vis.length === 1 ? "" : "s"}`;
  const chip = (what, name, attr) => `<span class="csl-fchip">${what}: <b>${esc(name)}</b> · ${
    n}<button type="button" ${attr} aria-label="Clear the filter">${closeSvg()}</button></span>`;
  const mode = (T.trade.modes || []).find((m) => m.id === T.st.mode);
  return (mode ? chip("Largest published mode", mode.name, "data-clear-mode") : "")
    + (T.st.zone ? chip("Zone", T.zone(T.st.zone)?.short, "data-clear-zone") : "");
}

function bars(T, vis) {
  const keys = (T.trade.modes || []).map((m) => ({ key: m.id, label: m.name,
    color: MODE_COLOR[m.id] || "#999" }));
  const rows = vis.map((r) => ({ key: routeKey(r), label: routeLabel(T, r), r,
    total: r.published_mcad * MCAD, text: value(r),
    parts: Object.fromEntries(keys.map((k) => [k.key, (r.mode_mcad?.[k.key] || 0) * MCAD])) }));
  T.routeHost.innerHTML = "";
  T.routeBars = stackedBars(T.routeHost, { rows, keys, fmt: (v) => money(v), max: T.vMax,
    ariaLabel: "Largest freight flows",
    onHover: (x) => {
      T.link.hover(x ? zoneHighlight(T, [T.zone(x.row.r.a), T.zone(x.row.r.b)], x.row.label)
        : null);
      T.setHotRoute?.(x ? x.row.key : null);
    },
    onClick: (x) => selectRoute(T, x.row.key) });
  if (!vis.length) {
    const z = T.st.zone;
    const why = (T.trade.listed || []).find((r) => r.a === z || r.b === z)?.reason;
    const see = why ? `; see the flows not drawn below (${esc(why)})` : "";
    T.routeHost.innerHTML = `<p class="csl-empty">None of the ${int(T.trade.routes.length)}
      drawn flows passes this filter${see}.</p>`;
  }
  T.routeBars.setSelected(T.st.route);
}

/** Re-render everything in this section from T.st (called by apply()). */
function drawRoutes(T, vis) {
  // rebuild the rows only when the filter changed what is shown (a rebuilt list never gets the
  // old rows' pointer leave, so drop their hover first); a selection only moves the mark
  const sig = vis.map(routeKey).join();
  if (sig !== T.routeSig) {
    T.routeSig = sig;
    T.link.hover(null);
    T.setHotRoute?.(null);
    bars(T, vis);
  }
  T.routeBars.setSelected(T.st.route);
  T.chipRow.innerHTML = chips(T, vis);
  const r = T.st.route && T.routeByKey.get(T.st.route);
  T.detail.innerHTML = r ? routeDetail(T, r) : "";
}

export function routes(T) {
  const t = T.trade;
  const body = section(T.el, { title: "Trade routes", kicker: t.vintage, note: `${esc(t.rule
    || "")} ${esc(t.path_note || "")} Bars split each flow's published value by mode; a `
    + "withheld mode has no bar. Click a flow to select it, here or on the map." });
  T.vMax = Math.max(1, ...(t.routes || []).map((r) => r.published_mcad * MCAD));
  T.modeHost = document.createElement("div");
  T.chipRow = document.createElement("div");
  T.chipRow.className = "csl-row csl-filterbar";
  T.routeHost = document.createElement("div");
  T.detail = document.createElement("div");
  body.append(T.modeHost, T.chipRow, T.routeHost, T.detail);
  modeMix(T, T.modeHost);
  body.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear-route]")) {
      selectRoute(T, T.st.route);
    }
    if (e.target.closest("[data-clear-mode]")) {
      setMode(T, T.st.mode);
    }
    if (e.target.closest("[data-clear-zone]")) {
      setZone(T, T.st.zone);
    }
  });
  T.drawRoutes = (vis) => drawRoutes(T, vis);
  const keys = (t.modes || []).map((m) => ({ key: m.id, label: m.name, color: MODE_COLOR[m.id] }));
  body.insertAdjacentHTML("beforeend", swatchLegend(keys, "Mode") + `<p class="csl-note">`
    + `${esc(t.scope || "")}</p>${notDrawn(T)}`);
}

/** The listed flows, one line per reason (each flow's own `reason` from trade.json). */
function notDrawn(T) {
  const by = new Map();
  for (const r of T.trade.listed || []) {
    by.set(r.reason, [...(by.get(r.reason) || []), r]);
  }
  return [...by].map(([why, list]) => `<p class="csl-note">Not drawn (${esc(why)}): ${list
    .map((r) => `${esc(T.zone(r.a)?.short)} – ${esc(T.zone(r.b)?.short)} ${value(r)}`)
    .join(" · ")}.</p>`).join("");
}

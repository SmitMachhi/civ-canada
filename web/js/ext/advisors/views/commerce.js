// Commerce advisor ("Master of Trade"): freight trade routes and zones (CFAF 2017), the busiest
// airports (Statistics Canada air traffic), the ports (Natural Earth, by map rank) and the road
// and rail network (CanVec).
import { esc } from "../core/util.js";
import { count3, int } from "../core/fmt.js";
import { missing, section, sourcesHtml, tiles } from "../core/view.js";
import { routes } from "./commerceTrade.js";
import { zoneAt, zones } from "./commerceZones.js";
import { apply, clearOne, createState, selectRoute, setZone } from "./commerceState.js";
import { routeKey } from "./commerceFmt.js";
import { routeOverlay } from "./commerceMap.js";
import { createTable } from "../core/table.js";
import { focusPoint, siteScale } from "../core/frame.js";
import { airports } from "./commerceAir.js";

function network(T) {
  const infra = T.infra;
  const body = section(T.el, { title: "Roads and rail", open: false, note: `${esc(infra.rules
    ?.roads || "")} ${esc(infra.rules?.rail || "")}` });
  const count = (list, i) => (list || []).filter((l) => l[2] === i).length;
  body.innerHTML = `<p class="csl-note">${(infra.road_classes || []).map((c, i) => `<b>${esc(
    c.name)}</b>: ${int(count(infra.roads, i))} hex links`).join(" · ")}<br>${(infra.rail_tiers
    || []).map((c, i) => `<b>${esc(c.name)}</b>: ${int(count(infra.rail, i))} hex links`)
    .join(" · ")}</p>`;
}

function ports(T) {
  const infra = T.infra;
  const abbr = new Map(T.app.data.provinces.map((p) => [p.pruid, p.abbr]));
  const body = section(T.el, { title: "Ports", kicker: infra.vintage?.ports, open: false,
    note: esc(infra.rules?.ports || "") });
  // listed by province then name (the file's order): no source ranks ports
  T.portTable = createTable(body, { caption: "Ports", maxHeight: 240,
    search: "Search ports", rows: infra.ports, rowKey: (r) => r.id,
    sort: { key: "prov", dir: "asc" }, columns: [
      { key: "name", label: "Port", align: "l", value: (r) => r.name, text: (r) => r.name },
      { key: "prov", label: "Prov.", align: "l", width: "50px",
        value: (r) => abbr.get(r.province), text: (r) => abbr.get(r.province) },
      { key: "rank", label: "Map rank", value: (r) => r.scalerank, text: (r) => r.scalerank,
        title: "Natural Earth's map rank (lower = drawn at smaller scales), not tonnage" }],
    onClick: (r) => focusPoint(T.app, r.x, r.y, siteScale(T.app, 3)) });
}

const LAYERS = ["trade", "hubs", "roads", "rail"];

/** Switch the trade, airport, road and rail layers on while the view is open. */
function showLayers(T) {
  const ui = T.app.ui;
  const was = (ui.mapToggles?.() || []).filter((t) => LAYERS.includes(t.id));
  for (const id of LAYERS) ui.setMapToggle?.(id, true);
  T.cleanup(() => {
    for (const t of was) ui.setMapToggle?.(t.id, t.on);
  });
}

export async function mount(ctx) {
  const [trade, infra] = await Promise.all([ctx.app.loadData("trade"),
    ctx.app.loadData("infrastructure")]);
  if (!trade || !infra) {
    ctx.el.innerHTML = missing(trade ? "infrastructure.json" : "trade.json");
    return {};
  }
  const zoneById = new Map(trade.zones.map((z) => [z.id, z]));
  const T = { ...ctx, trade, infra, zone: (id) => zoneById.get(id),
    provIdx: new Map(ctx.app.data.provinces.map((p, i) => [p.pruid, i])) };
  const top = trade.routes?.[0];
  // a withheld total (a suppressed cell) shows what its published cells add up to
  const topValue = (r) => (r.value_mcad == null ? `at least $${count3(r.published_mcad * 1e6)}`
    : `$${count3(r.value_mcad * 1e6)}`);
  T.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Largest flow", value: top ? `${T.zone(top.a)?.short} – ${T.zone(top.b)?.short}`
      : "–", sub: top ? `${topValue(top)} in 2017` : "" },
    { label: "Airports", value: int(infra.airports.length), sub: "with 2025 traffic" },
    { label: "Ports", value: int(infra.ports.length), sub: "Natural Earth, no tonnage" },
  ]));
  showLayers(T);
  createState(T);
  routeOverlay(T);
  routes(T);
  zones(T);
  apply(T);
  airports(T);
  ports(T);
  network(T);
  T.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, [...trade.sources,
    ...infra.sources], [esc(trade.path_note || ""), "Freight values are 2017 (the framework "
    + "is archived); airport counts are 2025."], ["Port tonnage: no openly licensed source "
    + "gives it, so every port is drawn at one size."]));
  return handlers(T);
}

const fly = (T, p) => focusPoint(T.app, p.x, p.y, siteScale(T.app, 3));

function handlers(T) {
  return {
    onMapHover(h) {
      if (h.item?.kind === "airport") T.airTable.setHot(h.item.data?.id);
      T.portTable.setHot(h.item?.kind === "port" ? h.item.data?.id : null);
      const r = h.item?.kind === "route" ? h.item.data?.route : null;
      T.routeBars.setHot(r ? routeKey(r) : null);
      T.setHotRoute?.(r ? routeKey(r) : null);
      const z = h.cell >= 0 ? zoneAt(T, h.cell, h.city) : null;
      T.zoneTable.setHot(z, false);
    },
    onMapClick(ev) {
      const kind = ev.item?.kind, data = ev.item?.data;
      if ((kind === "airport" || kind === "port") && data) {
        fly(T, data);
        return true;
      }
      if (kind === "route" && T.routeByKey.has(routeKey(data.route))) {
        selectRoute(T, routeKey(data.route));
        return true;
      }
      const z = ev.cell >= 0 ? zoneAt(T, ev.cell, ev.city) : null;
      if (z == null) return false;
      setZone(T, z);
      return true;
    },
    onEscape: () => clearOne(T),
  };
}

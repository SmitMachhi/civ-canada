// Commerce advisor ("Master of Trade"): freight trade routes and zones (CFAF 2017), the busiest
// airports (Statistics Canada air traffic) and the road and rail network (CanVec). No ports.
import { esc, fin } from "../core/util.js";
import { count3, int } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { missing, section, sourcesHtml, tiles } from "../core/view.js";
import { focusPoint, siteScale } from "../core/frame.js";
import { routes, zones } from "./commerceTrade.js";

function airports(T) {
  const infra = T.infra, cls = infra.airport_classes || {};
  const body = section(T.el, { title: "Airports", kicker: infra.vintage?.airports,
    note: `${esc(infra.rules?.airports || "")} A withheld count shows as a dash.` });
  const list = (infra.airports || []).map((a) => ({ ...a, key: a.id }));
  const maxE = Math.max(...list.map((a) => a.enplaned || 0), 1);
  T.airTable = createTable(body, { caption: "Airports", rank: true, maxHeight: 300, rows: list,
    search: "Search airports", sort: { key: "enplaned", dir: "desc" },
    searchText: (a) => `${a.name} ${a.city || ""} ${a.id}`, columns: [
      { key: "name", label: "Airport", align: "l", width: "minmax(0,1.8fr)", value: (a) => a.name,
        html: (a) => `${esc(a.name)} <span class="sub">${esc(cls[a.class] || "")}</span>` },
      { key: "enplaned", label: "Boarding", value: (a) => a.enplaned,
        text: (a) => count3(a.enplaned), bar: { max: maxE, color: "rgba(47,164,184,.35)" },
        title: "Passengers enplaned, 2025" },
      { key: "cargo", label: "Cargo", value: (a) => a.cargo_t,
        text: (a) => (fin(a.cargo_t) ? `${count3(a.cargo_t)} t` : "–"),
        title: "Tonnes loaded and unloaded" }],
    onHover: (a) => T.link.hover(a ? { cells: new Set([a.cell]), label: a.name } : null),
    onClick: (a) => focusPoint(T.app, a.x, a.y, siteScale(T.app, 3)) });
  if ((infra.unplaced || []).length) {
    body.insertAdjacentHTML("beforeend", `<p class="csl-note">${int(infra.unplaced.length)} `
      + "airports of the tables match no CanVec aerodrome and are not drawn (listed in the "
      + "Almanac).</p>");
  }
}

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
    { label: "Ports", value: "–", sub: "no licensed source" },
  ]));
  showLayers(T);
  routes(T);
  zones(T);
  airports(T);
  network(T);
  T.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, [...trade.sources,
    ...infra.sources], [esc(trade.path_note || ""), "Freight values are 2017 (the framework "
    + "is archived); airport counts are 2025."], [esc(infra.rules?.ports || "Ports: none.")]));
  return {
    onMapHover(h) {
      if (h.item?.kind === "airport") T.airTable.setHot(h.item.data?.id);
      const r = h.item?.kind === "route" ? h.item.data?.route : null;
      T.routeBars.setHot(r ? `${r.a}-${r.b}` : null);
    },
  };
}

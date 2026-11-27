// Commerce: the freight trade routes (CFAF 2017) and the freight zones.
import { esc, fin } from "../core/util.js";
import { count3, money } from "../core/fmt.js";
import { stackedBars } from "../core/bars.js";
import { createTable } from "../core/table.js";
import { section } from "../core/view.js";
import { swatchLegend } from "../core/legends.js";

const MCAD = 1e6;
// A figure that includes a suppressed cell is null in trade.json: say "withheld", never $0.
const cad = (mcad) => (fin(mcad) ? money(mcad * MCAD) : "withheld");
const value = (r) => (fin(r.value_mcad) ? cad(r.value_mcad)
  : `${cad(r.published_mcad)} + withheld`);
export const MODE_COLOR = { truck: "#ee8a1e", rail: "#d2402f", air: "#18a99a" };

/** The cities of one or two zones as a highlight (a whole-province zone lights its province). */
export function zoneHighlight(T, zones, label) {
  const cities = new Set(), provinces = new Set();
  for (const z of zones) {
    if (!z) continue;
    if (z.kind === "province") provinces.add(T.provIdx.get(z.province));
    else cities.add(z.anchor?.city);
  }
  const cells = new Set([...cities].flatMap((id) => T.app.cityById.get(id)?.footprint || []));
  return { cells, cities, provinces, dimOthers: true, label };
}

function routeDetail(T, row) {
  const r = row.r, t = T.trade;
  const mode = (t.modes || []).find((m) => m.id === r.top_mode)?.name || r.top_mode;
  const n = (v, k) => (fin(v) ? count3(v * k) : "withheld");
  return `<b>${esc(row.label)}</b>: ${value(r)}, ${n(r.tonnes_k, 1000)} tonnes, `
    + `${n(r.tkm_m, 1e6)} tonne-km, `
    + `${count3(r.dist_km)} km apart. Mostly ${esc(mode)}; largest commodity group: `
    + `${esc(t.commodities?.[r.top_commodity] || "–")}.`;
}

export function routes(T) {
  const t = T.trade, modes = t.modes || [];
  const body = section(T.el, { title: "Trade routes", kicker: t.vintage, note: `${esc(t.rule
    || "")} ${esc(t.path_note || "")} Bars split each flow's published value by mode; a `
    + "withheld mode has no bar." });
  const keys = modes.map((m) => ({ key: m.id, label: m.name,
    color: MODE_COLOR[m.id] || "#999" }));
  const v = (r) => r.published_mcad * MCAD;
  const rows = (t.routes || []).map((r) => ({ key: `${r.a}-${r.b}`, label: `${T.zone(r.a)?.short}`
    + ` – ${T.zone(r.b)?.short}`, total: v(r), r,
  parts: Object.fromEntries(keys.map((k) => [k.key, (r.mode_mcad?.[k.key] || 0) * MCAD])),
  text: value(r) }));
  T.routeBars = stackedBars(body, { rows, keys, fmt: (v) => money(v),
    ariaLabel: "Largest freight flows",
    onHover: (x) => T.link.hover(x ? zoneHighlight(T, [T.zone(x.row.r.a), T.zone(x.row.r.b)],
      x.row.label) : null),
    onClick: (x) => {
      T.link.base(zoneHighlight(T, [T.zone(x.row.r.a), T.zone(x.row.r.b)], x.row.label),
        { frame: true });
      T.detail.innerHTML = routeDetail(T, x.row);
    } });
  T.detail = document.createElement("p");
  T.detail.className = "csl-note";
  body.appendChild(T.detail);
  body.insertAdjacentHTML("beforeend", swatchLegend(keys, "Mode") + `<p class="csl-note">`
    + `${esc(t.scope || "")}</p>`);
  body.insertAdjacentHTML("beforeend", notDrawn(T));
}

/** The listed flows, one line per reason (each flow's own `reason` from trade.json). */
function notDrawn(T) {
  const by = new Map();
  for (const r of T.trade.listed || []) by.set(r.reason, [...(by.get(r.reason) || []), r]);
  return [...by].map(([why, list]) => `<p class="csl-note">Not drawn (${esc(why)}): ${list
    .map((r) => `${esc(T.zone(r.a)?.short)} – ${esc(T.zone(r.b)?.short)} ${value(r)}`)
    .join(" · ")}.</p>`).join("");
}

export function zones(T) {
  const body = section(T.el, { title: "Freight zones", note: "Each CFAF zone (a CMA or a whole "
    + "province or territory) with the value of freight that stays inside it, goes to other "
    + "zones, and crosses the border (2017)." });
  const tot = (z, k) => (fin(z.totals_mcad?.[k]) ? z.totals_mcad[k] * MCAD : null);
  createTable(body, { caption: "Freight zones", rank: true, maxHeight: 280, rows: T.trade.zones,
    rowKey: (z) => z.id, sort: { key: "within", dir: "desc" }, search: "Search zones",
    searchText: (z) => z.name, columns: [
      { key: "name", label: "Zone", align: "l", width: "minmax(0,1.6fr)", value: (z) => z.short,
        text: (z) => z.short },
      { key: "within", label: "Within", value: (z) => tot(z, "within"),
        text: (z) => cad(z.totals_mcad?.within) },
      { key: "other", label: "To zones", value: (z) => tot(z, "other_zones"),
        text: (z) => cad(z.totals_mcad?.other_zones) },
      { key: "foreign", label: "Abroad", value: (z) => tot(z, "foreign"),
        text: (z) => cad(z.totals_mcad?.foreign) }],
    onHover: (z) => T.link.hover(z ? zoneHighlight(T, [z], z.name) : null),
    onClick: (z) => T.link.base(zoneHighlight(T, [z], z.name), { frame: true }) });
}

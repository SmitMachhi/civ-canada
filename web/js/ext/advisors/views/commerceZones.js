// Commerce: the freight zones (CFAF 2017): their highlight on the map, the zone under a map
// click, the zones table and the selected zone's partners.
import { esc, fin } from "../core/util.js";
import { int } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { createTable } from "../core/table.js";
import { section } from "../core/view.js";
import { MODE_COLOR, cad } from "./commerceFmt.js";
import { setZone, visibleRoutes } from "./commerceState.js";

const MCAD = 1e6;

/** A zone's cells: its city's footprint, or a rest-of-province zone's province minus its CMAs. */
function zoneCells(T, z) {
  if (z.kind === "cma") {
    return T.app.cityById.get(z.city)?.footprint || [];
  }
  if (z.kind === "province") {
    return [];
  }
  const cut = new Set(T.trade.zones.filter((o) => o.kind === "cma" && o.province === z.province)
    .flatMap((o) => T.app.cityById.get(o.city)?.footprint || []));
  const ref = T.provIdx.get(z.province);
  return T.data.levels.provinces.cellsOf({ ref }).filter((c) => !cut.has(c));
}

/** The cities and cells of one or two zones as a highlight (a whole-province zone lights its
 * province). */
export function zoneHighlight(T, zones, label) {
  const cities = new Set(), provinces = new Set(), cells = new Set();
  for (const z of zones) {
    if (!z) {
      continue;
    }
    if (z.kind === "province") {
      provinces.add(T.provIdx.get(z.province));
    }
    if (z.anchor?.city) {
      cities.add(z.anchor.city);
    }
    for (const c of zoneCells(T, z)) {
      cells.add(c);
    }
  }
  return { cells, cities, provinces, dimOthers: true, label };
}

/** The zone of a map cell, or null: a CMA zone's footprint, else its province's whole-province
 * or rest-of-province zone. A city that is no zone's city gives null (its own click goes on). */
export function zoneAt(T, cell, city) {
  const province = cell >= 0 && T.app.w.raw.owner[cell] >= 0 ? T.app.w.raw.owner[cell] : null;
  if (!T.cmaOfCell) {
    T.cmaOfCell = new Map();
    for (const z of T.trade.zones) {
      if (z.kind === "cma") {
        for (const c of zoneCells(T, z)) {
          T.cmaOfCell.set(c, z.id);
        }
      }
    }
  }
  // a city banner spans hexes outside its footprint: the city decides first
  if (city) {
    return T.trade.zones.find((z) => z.city === city.id)?.id ?? null;
  }
  if (cell >= 0 && T.cmaOfCell.has(cell)) {
    return T.cmaOfCell.get(cell);
  }
  const pruid = province != null ? T.app.data.provinces[province]?.pruid : null;
  const z = pruid && T.trade.zones.find((o) => o.province === pruid && o.kind !== "cma");
  return z ? z.id : null;
}

function partnerRows(T, z) {
  const modeName = new Map((T.trade.modes || []).map((m) => [m.id, m.name]));
  return (z.partners || []).map(([id, v, m]) => ({ key: id, label: T.zone(id)?.short || id,
    value: fin(v) ? v : null, text: cad(v), sub: modeName.get(m) || m,
    color: MODE_COLOR[m] }));
}

/** The selected zone: its partners (file order: by published value) and its drawn flows. */
export function drawZone(T) {
  const z = T.st.zone ? T.zone(T.st.zone) : null;
  if ((z?.id ?? null) === T.zoneDrawn) {
    return;
  }
  T.zoneDrawn = z?.id ?? null;
  T.link.hover(null); // the old partner rows never get their pointer leave
  T.zoneTable.setSelected(z ? new Set([z.id]) : null);
  T.zDetail.innerHTML = "";
  if (!z) {
    return;
  }
  const n = visibleRoutes(T, { zone: z.id, mode: null }).length;
  T.zDetail.innerHTML = `<h4 class="csl-h4">${esc(z.name)}: largest partners</h4>`;
  barList(T.zDetail, { compact: true, rank: true, ariaLabel: "Largest partner zones",
    rows: partnerRows(T, z),
    onHover: (row) => T.link.hover(row ? zoneHighlight(T, [T.zone(row.key)],
      T.zone(row.key)?.name) : null),
    onClick: (row) => setZone(T, row.key) });
  T.zDetail.insertAdjacentHTML("beforeend", `<p class="csl-note">${int(n)} of the ${int(
    T.trade.routes.length)} drawn flows touch ${esc(z.short)}. <button type="button"
    class="csl-mini" data-clear-zone>Clear</button></p>`);
}

export function zones(T) {
  const body = section(T.el, { title: "Freight zones", note: "Each CFAF zone (a CMA or a whole "
    + "province or territory) with the value of freight that stays inside it, goes to other "
    + "zones, and crosses the border (2017). Click a zone, here or on the map, to see its "
    + "largest partners and only its flows." });
  const tot = (z, k) => (fin(z.totals_mcad?.[k]) ? z.totals_mcad[k] * MCAD : null);
  const col = (key, label, k) => ({ key, label, value: (z) => tot(z, k),
    text: (z) => cad(z.totals_mcad?.[k]) });
  T.zoneTable = createTable(body, { caption: "Freight zones", rank: true, maxHeight: 280,
    rows: T.trade.zones, rowKey: (z) => z.id, sort: { key: "within", dir: "desc" },
    search: "Search zones", searchText: (z) => z.name, columns: [
      { key: "name", label: "Zone", align: "l", width: "minmax(0,1.6fr)", value: (z) => z.short,
        text: (z) => z.short },
      col("within", "Within", "within"), col("other", "To zones", "other_zones"),
      col("foreign", "Abroad", "foreign")],
    onHover: (z) => T.link.hover(z ? zoneHighlight(T, [z], z.name) : null),
    onClick: (z) => setZone(T, z.id) });
  T.zDetail = document.createElement("div");
  T.zDetail.className = "csl-detail";
  body.appendChild(T.zDetail);
  T.zDetail.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear-zone]")) {
      setZone(T, T.st.zone);
    }
  });
}

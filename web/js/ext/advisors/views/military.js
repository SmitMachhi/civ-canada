// Military advisor ("General"): National Defence properties, serving members, veterans, Defence
// civilians and Defence services value added by province, and garrison cities.
import { esc, fin } from "../core/util.js";
import { count3, money, pct } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { mapPicker } from "../core/controls.js";
import { missing, section, sourcesHtml, tiles } from "../core/view.js";
import { el } from "../core/dom.js";
import { extendData } from "../core/extend.js";
import { rowsHighlight } from "../core/data.js";
import { provinceLens } from "../core/lenses.js";
import { frameCells } from "../core/frame.js";
import { apply, bubbles, flyTo, largeGround, properties } from "./militaryBases.js";
import { provinceCard, veterans } from "./militaryPeople.js";
import { provinces } from "./militaryProvinces.js";

const STEEL_RAMP = ["#141b26", "#2a3a52", "#46627f", "#6f91ad", "#a9c3d6", "#eef4f8"];

function garrisons(M, enc, rule) {
  const cities = M.data.levels.cities;
  const body = section(M.el, { title: "Garrison cities", note: esc(rule || "") });
  const rows = Object.entries(enc || {}).map(([id, g]) => ({ ...g, key: id,
    row: cities.byKey.get(id) })).filter((g) => g.row);
  M.gTable = createTable(body, { caption: "Garrison cities", rank: true, maxHeight: 250,
    search: "Search cities", searchText: (g) => `${g.row.name} ${g.row.sub || ""}`, rows,
    sort: { key: "share", dir: "desc" }, columns: [
      { key: "name", label: "City", align: "l", width: "minmax(0,1.6fr)", value: (g) => g.row.name,
        html: (g) => `${esc(g.row.name)} <span class="sub">${esc(g.row.sub)}</span>` },
      { key: "tier", label: "Tier", align: "l", value: (g) => g.tier,
        text: (g) => (g.tier === "fortress" ? "Fortress" : "Garrison") },
      { key: "serving", label: "Serving", value: (g) => g.serving, text: (g) => count3(g.serving) },
      { key: "share", label: "Share", value: (g) => g.serving_share,
        text: (g) => pct(g.serving_share, 2),
        bar: { max: Math.max(...rows.map((g) => g.serving_share || 0), 0.01),
        color: "rgba(135,150,171,.35)" } }],
    onHover: (g) => M.link.hover(g ? rowsHighlight(cities, [g.row]) : null),
    onClick: (g) => cities.focus(g.row) });
}

function setup(ctx, mil) {
  const M = { ...ctx, mil, st: { tier: "big", prov: null },
    insts: (mil.installations || []).map((it) => ({ ...it, key: it.id })) };
  M.instByKey = new Map(M.insts.map((it) => [it.key, it]));
  M.cellInst = new Map();
  for (const it of M.insts) {
    if (!fin(it.cell)) {
      continue;
    }
    const prev = M.cellInst.get(it.cell);
    if (!prev || (it.area_km2 || 0) > (prev.area_km2 || 0)) {
      M.cellInst.set(it.cell, it);
    }
  }
  M.apply = () => apply(M);
  M.setProvince = (p, fly = false) => {
    M.st.prov = p;
    M.stacks?.setSelected(p);
    M.apply();
    provinceCard(M);
    const i = M.app.data.provinces.findIndex((x) => x.pruid === p);
    if (p && fly) {
      frameCells(M.app, M.data.levels.provinces.cellsOf({ ref: i }));
    }
  };
  return M;
}

function picker(M) {
  const row = el("div", "csl-sec csl-mapsec");
  M.el.appendChild(row);
  const share = () => provinceLens(M.data, "serving-share", (p) => M.mil.provinces?.[p]
    ?.serving_share ?? null, { name: "Serving members by province", format: "pct",
    ramp: STEEL_RAMP, unit: "of residents 17+", source: "census_military",
    description: M.mil.rules?.serving });
  const vets = () => provinceLens(M.data, "veterans-share", (p) => M.mil.provinces?.[p]
    ?.veterans_share ?? null, { name: "Veterans by province", format: "pct", ramp: STEEL_RAMP,
    unit: "of residents 17+", source: "census_veterans", description: M.mil.rules?.veterans });
  mapPicker(M, row, { value: "terrain", options: [{ value: "terrain", label: "Terrain",
    lens: () => null }, { value: "serving", label: "Serving share", lens: share },
  { value: "veterans", label: "Veterans share", lens: vets }] });
  row.appendChild(el("p", "csl-note", "Both maps colour whole provinces and territories: "
    + "serving members and veterans are not published by census division."));
}

function api(M) {
  return {
    onMapHover(h) {
      const own = h.cell >= 0 ? M.app.w.raw.owner[h.cell] : -1;
      M.stacks?.setHot(own >= 0 ? M.app.data.provinces[own].pruid : null);
      const c = h.cell >= 0 ? M.data.levels.cities.rowAtCell(h.cell) : null;
      M.gTable?.setHot(c ? c.key : null, false);
      const fort = h.item?.kind === "fort" ? M.instByKey.get(h.item.data?.id) : null;
      const inst = fort ?? (h.cell >= 0 ? M.cellInst.get(h.cell) : null);
      if (inst) {
        M.table.setHot(inst.key);
        M.largeTable.setHot(inst.key, false);
      } else {
        M.table.setHot(null, false);
        M.largeTable.setHot(null, false);
      }
      const row = h.cell >= 0 ? M.data.levels[M.vLevel].rowAtCell(h.cell) : null;
      M.vTable?.setHot(row ? row.key : null, false);
    },
    onMapClick(ev) {
      if (ev.item?.kind === "fort") {
        flyTo(M, ev.item.data);
        return true;
      }
      const own = ev.cell >= 0 ? M.app.w.raw.owner[ev.cell] : -1;
      if (ev.city || own < 0) {
        return false;
      }
      const p = M.app.data.provinces[own].pruid;
      M.setProvince(M.st.prov === p ? null : p);
      return true;
    },
    onEscape() {
      if (!M.st.prov) {
        return false;
      }
      M.setProvince(null);
      return true;
    },
  };
}

export async function mount(ctx) {
  const files = await extendData(ctx.data, ["military", "districts"]);
  const mil = files.military;
  if (!mil) {
    ctx.el.innerHTML = missing("military.json");
    return {};
  }
  const M = setup(ctx, mil), n = mil.national || {};
  M.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Serving members", value: count3(n.serving), sub: `${pct(n.serving_share, 2)} of `
      + `residents 17+ (${mil.vintage?.serving})` },
    { label: "Veterans", value: count3(n.veterans), sub: `${pct(n.veterans_share, 1)} of `
      + `residents 17+ (${mil.vintage?.veterans})` },
    { label: "Defence civilians", value: count3(n.civilians?.total), sub: mil.vintage?.civilians },
    { label: "Defence value added", value: money(n.value_added_cad), sub: "2023, not spending" },
  ]) + `<p class="csl-callout">No headcount is published for any base, and the directory names `
    + "no service branch: every property is the same fort, sized by its land.</p>");
  picker(M);
  properties(M);
  bubbles(M);
  provinces(M);
  garrisons(M, files.districts?.encampments, files.districts?.rule?.encampment);
  veterans(M);
  largeGround(M);
  M.apply();
  M.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, mil.sources, [esc(mil.caveats
    || ""), esc(n.value_added_scope || "")],
  [
    "Service branches (Army, Navy, Air Force) and Regular against Reserve: not published by "
      + "province or base, so there are no branch colours or chips.",
    "Defence spending, contracts and grants by province: no public table; value added (mostly "
      + "pay) is shown instead and labelled as such.",
    "Property outlines and status: the directory gives a point and a land area only.",
    "Serving members and veterans by census division: Tables 98-10-0141 and 98-10-0142 stop "
      + "at CMAs and CAs, so their maps colour whole provinces and territories.",
  ]));
  return api(M);
}

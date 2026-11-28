// Energy and Resources advisor ("Minister of Power"): the mapped power plants, mines and oil
// and gas fields (resources.json), and each province's power capacity (provinces.json energy).
import { esc, fin } from "../core/util.js";
import { int, mw } from "../core/fmt.js";
import { barList, stackedBars } from "../core/bars.js";
import { shareBar } from "../core/shares.js";
import { missing, section, sourcesHtml, tiles } from "../core/view.js";
import { glyphOf } from "../core/dom.js";
import { frameCells } from "../core/frame.js";
import { chipHtml, explainer, filters, flyTo, legend, sites, visible } from "./energySites.js";
import { resourceOutput } from "./provinceOutput.js";

const GROUPS = [
  { id: "thermal", label: "Thermal and nuclear",
    types: ["nuclear", "coal_plant", "gas_plant", "oil_plant", "biomass_plant"] },
  { id: "water", label: "Hydro", types: ["hydro", "pumped_storage"] },
  { id: "renew", label: "Wind and solar", types: ["wind", "solar"] },
  { id: "mines", label: "Mines", types: ["uranium", "diamonds", "precious_metals", "base_metals",
    "iron", "other_metals", "coal_mine", "industrial_minerals"] },
  { id: "fields", label: "Oil sands, oil and gas",
    types: ["oil_sands_mine", "bitumen_field", "oil_field", "oil_gas_field", "gas_field"] },
];
// provinces.json energy keys with no map type of their own
const EXTRA = { tidal: { name: "Tidal", color: "#4fd1c5" }, other_source: { name: "Other",
  color: "#9a9aa8" } };

function mix(G) {
  const nat = G.res.summary?.national || {};
  const body = section(G.el, { title: "The mapped power sites", kicker: "Plants of 100 MW or "
    + "more; wind and solar hexes of 100 MW or more", note: "Capacity of the power sites on the "
    + "map, by type. Smaller plants are not mapped, so this is <b>not</b> Canada's total "
    + "capacity (the province chart below counts more). Click a type to show only it." });
  const parts = G.mwTypes.map((t) => ({ key: t.id, label: t.name, value: nat[t.id]?.value || 0,
    color: t.color, text: mw(nat[t.id]?.value), icon: glyphOf(t, 14) }))
    .sort((a, b) => b.value - a.value);
  const hover = (p) => {
    if (!p) {
      G.link.hover(null);
      return G.circles?.setSelected(null);
    }
    const its = visible(G).filter((it) => it.type === p.key);
    G.link.hover({ resources: new Set(its.map((it) => it.idx)), dimOthers: true,
      label: p.label });
    G.circles?.setSelected(new Set(its.map((it) => it.key)));
  };
  const solo = (p) => {
    const only = G.st.on.size === 1 && G.st.on.has(p.key);
    G.st.on = only ? new Set(G.types.map((t) => t.id)) : new Set([p.key]);
    G.typeChips.set(G.st.on);
    G.apply();
  };
  shareBar(body, { parts, legend: false, onHover: hover, onClick: solo });
  G.mixBars = barList(body, { rows: parts.map((p) => ({ ...p, sub: `${int(nat[p.key]?.count
    || 0)} sites` })), onHover: hover, onClick: solo, ariaLabel: "Mapped capacity by type" });
}

function provinces(G) {
  const body = section(G.el, { title: "Power capacity by province", note: `${esc(G.app.data
    .provinces.find((p) => p.energy)?.energy?.note || "")} Click a province to filter the map.` });
  const keys = Object.keys(G.app.data.provinces.find((p) => p.energy).energy.by_type)
    .map((k) => ({ key: k, label: G.typeById.get(k)?.name || EXTRA[k]?.name || k,
      color: G.typeById.get(k)?.color || EXTRA[k]?.color || "#999" }));
  const rows = G.app.data.provinces.map((p, i) => ({ key: p.pruid, label: p.name, idx: i,
    parts: p.energy?.by_type || {}, total: p.energy?.total, text: mw(p.energy?.total) }))
    .filter((r) => fin(r.total)).sort((a, b) => b.total - a.total);
  G.stacks = stackedBars(body, { rows, keys, fmt: (v) => mw(v), ariaLabel: "Power by province",
    onHover: (x) => G.link.hover(x ? { provinces: new Set([x.row.idx]), dimOthers: true,
      resources: x.part ? new Set(G.items.filter((it) => it.province === x.row.key
        && it.type === x.part).map((it) => it.idx)) : undefined,
      label: x.part ? `${x.row.label}: ${keys.find((k) => k.key === x.part)?.label}`
        : x.row.label } : null),
    onClick: (x) => G.setProvince(G.st.prov === x.row.key ? null : x.row.key, true) });
  const none = G.app.data.provinces.filter((p) => !p.energy).map((p) => p.name);
  if (none.length) {
    body.insertAdjacentHTML("beforeend", `<p class="csl-note">No plant in either file: ${esc(
      none.join(", "))}.</p>`);
  }
}

function apply(G) {
  const s = G.st;
  const typesOn = s.min ? new Set([...s.on].filter(G.isMW)) : s.on;
  G.setResourceFilter(typesOn.size === G.types.length && !s.min ? null
    : { types: new Set(typesOn), minValue: s.min || undefined });
  const vis = visible(G);
  G.table.setRows(vis);
  const vMax = Math.max(1, ...G.items.filter((it) => G.isMW(it.type) && fin(it.value))
    .map((it) => it.value));
  G.circles.set(vis.filter((it) => G.isMW(it.type) && fin(it.value)).map((it) => ({ key: it.key,
    x: it.x, y: it.y, value: it.value, color: G.typeById.get(it.type).color, it })), { vMax });
  const i = s.prov ? G.app.data.provinces.findIndex((p) => p.pruid === s.prov) : -1;
  G.link.base({ dimOthers: true, provinces: i >= 0 ? new Set([i]) : undefined });
  G.provChip.innerHTML = s.prov ? chipHtml(G.app.data.provinces[i].name, vis.length) : "";
  G.legendBox.innerHTML = legend(vMax);
  G.mixBars.setSelected(s.on.size === 1 ? [...s.on][0] : null);
}

function setup(ctx, res) {
  const types = res.types, typeById = new Map(types.map((t) => [t.id, t]));
  const G = { ...ctx, res, types, typeById,
    items: res.items.map((it, i) => ({ ...it, idx: i, key: String(i) })),
    isMW: (t) => typeById.get(t)?.unit === "MW", mwTypes: types.filter((t) => t.unit === "MW"),
    groups: GROUPS.map((g) => ({ ...g, types: g.types.filter((t) => typeById.has(t)) })),
    st: { on: new Set(types.map((t) => t.id)), min: 0, prov: null } };
  G.apply = () => apply(G);
  G.setProvince = (p, fly = false) => {
    G.st.prov = p;
    G.stacks.setSelected(p);
    G.apply();
    const i = G.app.data.provinces.findIndex((x) => x.pruid === p);
    if (p && fly) {
      frameCells(G.app, G.data.levels.provinces.cellsOf({ ref: i }));
    }
  };
  return G;
}

// The national totals as tiles, and the summary's note.
function headline(G, res) {
  const nat = res.summary?.national || {};
  const sum = (ids, k) => ids.reduce((a, t) => a + (nat[t]?.[k] || 0), 0);
  G.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Mapped power", value: mw(sum(G.mwTypes.map((t) => t.id), "value")),
      sub: `${int(sum(G.mwTypes.map((t) => t.id), "count"))} sites of 100 MW or more` },
    { label: "Mines", value: int(sum(GROUPS[3].types, "count")), sub: "Map 900A, oil sands apart" },
    { label: "Oil and gas", value: int(sum(GROUPS[4].types, "count")), sub: "fields and oil "
      + "sands mines" },
  ]) + `<p class="csl-callout">${esc(res.summary?.note || "")}</p>`);
}

export function mount(ctx) {
  const res = ctx.app.data.resources;
  if (!res) {
    ctx.el.innerHTML = missing("resources.json");
    return {};
  }
  const G = setup(ctx, res);
  ctx.setShowResources(true);
  headline(G, res);
  mix(G);
  filters(G);
  sites(G);
  provinces(G);
  resourceOutput(G);
  explainer(G);
  G.circles = G.bubbles("sites", { rMax: 24, tip: (b) => `<b>${esc(b.it.name)}</b><br>`
    + `${esc(G.typeById.get(b.it.type).name)} · <b>${mw(b.it.value)}</b>${b.it.detail
      ? `<br><span class="sub">${esc(b.it.detail)}</span>` : ""}`,
  onHover: (b) => G.table.setHot(b ? b.key : null), onClick: (b) => {
    G.table.setHot(b.key);
    flyTo(G, b.it);
  } });
  G.apply();
  G.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, [...res.sources,
    "mineral_production", "crude_oil_production"], Object.values(
    res.rules || {}).map((t) => esc(t)), ["Mine and field sizes: no public Canadian file gives a "
    + "mine's output or staff, nor a field's size, so mines and fields are counted, never sized "
    + "(no size slider for them, no tonnes or employees)."]));
  return {
    onMapHover(h) {
      const it = h.resource ? G.items[res.items.indexOf(h.resource)] : null;
      if (it) {
        G.table.setHot(it.key);
      }
    },
    onEscape() {
      if (!G.st.prov) {
        return false;
      }
      G.setProvince(null);
      return true;
    },
  };
}

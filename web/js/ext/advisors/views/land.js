// Land advisor ("Surveyor General"): national land cover, where each cover dominates, the
// provinces' make-up and who works the land.
import { esc, labourForce, ratio, topBy } from "../core/util.js";
import { count3, int, pct } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { shareBar } from "../core/shares.js";
import { lensButton, segmented } from "../core/controls.js";
import { row, section, selLine, sourcesHtml, tiles } from "../core/view.js";
import { el } from "../core/dom.js";
import { LAND_COLOR, LAND_KEYS, LAND_LABEL, LAND_LENS } from "../core/fields.js";
import { rowsHighlight } from "../core/data.js";
import { provinceMakeup } from "./landProvinces.js";

/** National shares (mean over Canadian land hexes with a cover) and each hex's largest cover. */
function cover(app) {
  const P = app.w.raw.pct, owner = app.w.raw.owner;
  const sums = Object.fromEntries(LAND_KEYS.map((k) => [k, 0]));
  const dominant = new Map(LAND_KEYS.map((k) => [k, []]));
  const domOf = new Map();
  let cells = 0;
  for (let i = 0; i < app.w.grid.size; i++) {
    if (!(owner[i] >= 0) || !app.w.raw.cover?.[i]) {
      continue;
    }
    let best = null, bv = 0;
    for (const k of LAND_KEYS) {
      const v = P[k]?.[i] || 0;
      sums[k] += v;
      if (v > bv) {
        bv = v;
        best = k;
      }
    }
    cells++;
    if (best) {
      dominant.get(best).push(i);
      domOf.set(i, best);
    }
  }
  const share = Object.fromEntries(LAND_KEYS.map((k) => [k, cells ? sums[k] / (cells * 100)
    : 0]));
  return { share, dominant, domOf, cells };
}

function pin(L, k) {
  L.pinned = k;
  L.sb.setSelected(k);
  L.link.base(k ? L.domHighlight(k) : null, { frame: true });
  if (!k) {
    return L.line.set("");
  }
  const n = L.C.dominant.get(k).length;
  const lens = L.app.lensById?.get(LAND_LENS[k]);
  L.line.set(`<b>${esc(LAND_LABEL[k])}</b> is the largest cover on <b>${int(n)}</b> hexes `
    + `(${pct(n / L.C.cells, 0)} of the land hexes) and covers ${pct(L.C.share[k])} of all land.`
    + (lens ? ` <button type="button" class="csl-mini" data-lens="${esc(lens.id)}">Show the `
      + `${esc(lens.name)} lens</button>` : ""));
}

function composition(L) {
  const body = section(L.el, { title: "What covers the country", kicker: "Canada", note: "Share "
    + "of the land in each cover type (2020 Land Cover of Canada, averaged over every hex). "
    + "Hover a type to light up the hexes where it is the largest cover; click to keep them "
    + "lit." });
  const { share } = L.C;
  const other = Math.max(0, 1 - LAND_KEYS.reduce((a, k) => a + share[k], 0));
  const parts = [...LAND_KEYS.map((k) => ({ key: k, label: LAND_LABEL[k], value: share[k],
    color: LAND_COLOR[k], text: pct(share[k]) })).sort((a, b) => b.value - a.value),
  { key: "other", label: "Other (barren land, snow and ice)", value: other, color: "#6c6358",
    text: pct(other) }];
  L.domHighlight = (k) => ({ cells: new Set(L.C.dominant.get(k)), dimOthers: true,
    color: LAND_COLOR[k], label: LAND_LABEL[k] });
  L.sb = shareBar(body, { parts,
    onHover: (p) => L.link.hover(p && p.key !== "other" ? { ...L.domHighlight(p.key),
      color: "#fff3c4" } : null),
    onClick: (p) => pin(L, p.key === "other" || L.pinned === p.key ? null : p.key) });
  L.line = selLine(body, () => pin(L, null));
  L.line.el.addEventListener("click", (e) => {
    const id = e.target.closest("[data-lens]")?.dataset.lens;
    if (id) {
      L.app.setLens(id);
    }
  });
  const lr = row(body);
  for (const [id, label] of [["forest", "Forest lens"], ["farmland", "Farmland lens"],
    ["developed", "Built-up lens"]]) {
    const b = lensButton(L.app, id, label);
    if (b) {
      lr.appendChild(b);
    }
  }
}

function drawFood(L, host, level) {
  host.innerHTML = "";
  const lv = L.data.levels[level];
  const src = (r) => (level === "cities" ? r.ref : L.app.data.provinces[r.ref]);
  const share = (r) => ratio(r.v.y_food, labourForce(src(r)));
  const list = topBy(lv.rows, share, { n: 10, min: level === "cities" ? 100000 : 0 });
  barList(host, { rank: true, ariaLabel: "Farm, forestry and fishing labour force",
    rows: list.map((x) => ({ key: x.r.key, label: x.r.name,
      sub: `${count3(x.r.v.y_food)} in the labour force`,
      value: x.v, text: pct(x.v), color: L.food?.color, row: x.r })),
    onHover: (r) => L.link.hover(r ? rowsHighlight(lv, [r.row]) : null),
    onClick: (r) => lv.focus(r.row) });
}

function workers(L) {
  const body = section(L.el, { title: "Who works the land", note: `${esc(L.food?.description
    || "")} Ranked by share of the labour force with an industry; cities of 100K+ people.` });
  const host = el("div");
  segmented(body, { label: "Areas", value: "provinces", options: [{ value: "provinces",
    label: "Provinces and territories" }, { value: "cities", label: "Cities" }],
  onChange: (v) => drawFood(L, host, v) });
  body.appendChild(host);
  drawFood(L, host, "provinces");
}

export function mount(ctx) {
  const L = { ...ctx, C: cover(ctx.app), pinned: null,
    food: ctx.app.data.nation.yields?.find((y) => y.key === "food") };
  const s = L.C.share;
  L.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Forest", value: pct(s.forest, 0), sub: "of the land", color: LAND_COLOR.forest },
    { label: "Tundra", value: pct(s.tundra, 0), sub: "of the land", color: LAND_COLOR.tundra },
    { label: "Cropland", value: pct(s.crop, 1), sub: "annual crops", color: LAND_COLOR.crop },
  ]));
  composition(L);
  const table = provinceMakeup(L);
  workers(L);
  // R is the hex circumradius in km of an equal-area map, so a hex is (3√3/2)·R² km².
  const hexKm2 = 1.5 * Math.sqrt(3) * ctx.app.w.grid.R ** 2;
  L.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ["landcover_2020",
    "census_profile"], [
    `Land cover is the 2020 Land Cover of Canada (30 m) sampled into hexes of ${int(hexKm2)} km² `
      + "each, so small features (a river valley's farms, a small town) blur into their "
      + "surroundings.",
    "Cropland is annual crops only; pasture and hay count as grassland. Built-up is the "
      + "urban class.",
    "The farm, forestry and fishing labour force is counted where it lives (2021 Census).",
  ]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? L.data.levels.provinces.rowAtCell(h.cell) : null;
      table.setHot(r ? r.key : null);
      L.sb.setHot(h.cell >= 0 ? L.C.domOf.get(h.cell) ?? null : null);
    },
    onEscape() {
      if (!L.pinned) {
        return false;
      }
      pin(L, null);
      return true;
    },
  };
}

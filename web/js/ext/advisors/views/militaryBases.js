// Military: the National Defence properties (Directory of Federal Real Property) on the map and
// in a table, filtered by size tier and province, and the large holdings.
import { esc, fin } from "../core/util.js";
import { count3, int } from "../core/fmt.js";
import { sizeLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { row, section } from "../core/view.js";
import { closeSvg } from "../core/dom.js";
import { focusPoint, siteScale } from "../core/frame.js";

const AREA_CAP = 3000; // km²: circles stop growing here (a few holdings are far larger)
const TIER = { major: "Major", base: "Base", site: "Site" };
const STEEL = "#8796ab";

export const flyTo = (M, r) => focusPoint(M.app, r.x, r.y, siteScale(M.app, 3));

export function visible(M) {
  const s = M.st;
  return M.insts.filter((it) => (s.tier === "all" || it.tier === "major"
    || (s.tier === "big" && it.tier === "base")) && (!s.prov || it.province === s.prov));
}

const abbr = (M, p) => M.app.data.provinces.find((x) => x.pruid === p)?.abbr || p;
// People employed in defence services living in the property's census division: a division
// figure that every property there shares.
const divEmployed = (M, r) => M.mil.divisions?.[r.division]?.defence_employed ?? null;

function table(M, body) {
  return createTable(body, { caption: "National Defence properties", rank: true,
    maxHeight: 280, search: "Search properties", rows: [], sort: { key: "area", dir: "desc" },
    searchText: (r) => `${r.name} ${r.csd || ""}`, columns: [
      { key: "name", label: "Property", align: "l", width: "minmax(0,1.9fr)",
        value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.csd
          || "")}</span>` },
      { key: "tier", label: "Tier", align: "l", width: "50px", hideBelow: 460,
        value: (r) => ({ major: 0, base: 1, site: 2 })[r.tier], text: (r) => TIER[r.tier] },
      { key: "prov", label: "Prov.", align: "l", width: "46px", value: (r) => abbr(M, r.province),
        text: (r) => abbr(M, r.province) },
      { key: "area", label: "Land", width: "minmax(0,.8fr)", value: (r) => r.area_km2,
        text: (r) => (fin(r.area_km2) ? `${count3(r.area_km2)} km²` : "–") },
      { key: "div", label: "Defence employed in division", short: "Division defence",
        width: "minmax(0,.9fr)", hideBelow: 330, rankless: true, value: (r) => divEmployed(M, r),
        text: (r) => (fin(divEmployed(M, r)) ? count3(divEmployed(M, r)) : "withheld"),
        title: M.mil.rules?.defence_employed }],
    onHover: (r) => {
      M.link.hover(r ? { cells: new Set([r.cell]), label: r.name } : null);
      M.circles.setHot(r ? r.key : null);
    },
    onClick: (r) => flyTo(M, r) });
}

export function properties(M) {
  const body = section(M.el, { title: "Defence properties", kicker: M.mil.vintage?.properties,
    note: `${esc(M.mil.rules?.properties || "")} ${esc(M.mil.rules?.tier || "")} Circle area `
      + `follows the property's land (capped at ${int(AREA_CAP)} km²). The last column: `
      + `${esc(M.mil.rules?.defence_employed || "")}` });
  segmented(row(body), { label: "Size", value: M.st.tier, options: [{ value: "major",
    label: "Major" }, { value: "big", label: "Major and bases" }, { value: "all",
    label: "Every property" }], onChange: (v) => {
    M.st.tier = v;
    M.apply();
  } });
  M.provChip = row(body);
  M.provChip.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear-prov]")) {
      M.setProvince(null);
    }
  });
  body.insertAdjacentHTML("beforeend", sizeLegend([10, 200, AREA_CAP], (v) => 14
    * Math.sqrt(v / AREA_CAP), (v) => `${int(v)} km²`, "Circle area = land of the property"));
  M.table = table(M, body);
}

export function bubbles(M) {
  M.circles = M.bubbles("bases", { rMax: 14, minR: 2.6, alpha: 0.6,
    tip: (b) => `<b>${esc(b.it.name)}</b><br>${TIER[b.it.tier]} · ${count3(b.it.area_km2)} km²`
      + `${b.it.csd ? `<br><span class="sub">${esc(b.it.csd)}</span>` : ""}`,
    onHover: (b) => M.table.setHot(b ? b.key : null),
    onClick: (b) => flyTo(M, b.it) });
}

export function apply(M) {
  const vis = visible(M);
  M.table.setRows(vis);
  M.circles.set(vis.map((it) => ({ key: it.key, x: it.x, y: it.y, value: fin(it.area_km2)
    ? Math.min(AREA_CAP, it.area_km2) : 0, color: STEEL, it })), { vMax: AREA_CAP });
  const i = M.st.prov ? M.app.data.provinces.findIndex((p) => p.pruid === M.st.prov) : -1;
  M.link.base(i >= 0 ? { provinces: new Set([i]), dimOthers: true } : null);
  M.provChip.innerHTML = i >= 0 ? `<span class="csl-fchip">Province: <b>${esc(M.app.data
    .provinces[i].name)}</b> · ${int(vis.length)} properties<button type="button"
    data-clear-prov aria-label="Clear the province filter">${closeSvg()}</button></span>` : "";
}

export function largeGround(M) {
  const big = M.insts.filter((it) => it.large);
  const body = section(M.el, { title: "Large holdings", note: esc(M.mil.rules?.large_ground
    || "") });
  M.largeTable = createTable(body, { caption: "Largest Defence properties", rank: true,
    maxHeight: 240, rows: big, sort: { key: "area", dir: "desc" }, columns: [
      { key: "name", label: "Property", align: "l", width: "minmax(0,2fr)", value: (r) => r.name,
        text: (r) => r.name },
      { key: "prov", label: "Prov.", align: "l", width: "46px", value: (r) => abbr(M, r.province),
        text: (r) => abbr(M, r.province) },
      { key: "area", label: "Land", value: (r) => r.area_km2, text: (r) => `${count3(r.area_km2)}`
        + " km²", bar: { max: Math.max(...big.map((r) => r.area_km2), 1),
        color: "rgba(194,74,62,.3)" } }],
    onHover: (r) => M.link.hover(r ? { cells: new Set([r.cell]), dimOthers: true,
      color: "#f09a7f", label: r.name } : null),
    onClick: (r) => flyTo(M, r) });
}

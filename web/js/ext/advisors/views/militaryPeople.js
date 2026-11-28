// Military: the province or territory card (people, value added and properties of the one
// clicked) and veterans by province or city, as published (Table 98-10-0142: no division level).
import { esc, fin } from "../core/util.js";
import { count3, int, money, pct } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { h4, row, section, tiles } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";
import { flyTo } from "./militaryBases.js";

const share = (v, d = 2) => (fin(v) ? `${pct(v, d)} of residents 17+` : "withheld or no row");

function cardHtml(M, prov, p) {
  const own = M.insts.filter((it) => it.province === prov.pruid)
    .sort((a, b) => (b.area_km2 || 0) - (a.area_km2 || 0));
  return `<div class="csl-card-detail">${h4(prov.name)}${tiles([
    { label: "Serving members", value: count3(p.serving), sub: share(p.serving_share) },
    { label: "Veterans", value: count3(p.veterans), sub: share(p.veterans_share, 1) },
    { label: "Defence civilians", value: fin(p.civilians) ? count3(p.civilians) : "–",
      sub: fin(p.civilians) ? "by province of work" : "no row in the file" },
  ])}${tiles([
    { label: "Defence value added", value: fin(p.value_added_cad) ? money(p.value_added_cad)
      : "–", sub: fin(p.value_added_share) ? `${pct(p.value_added_share)} of the province's `
      + "GDP, not spending" : "not published" },
    { label: "Defence properties", value: int(p.properties), sub: `${count3(p.area_km2)} km² `
      + `of land; ${int(own.length)} on the map` },
  ])}${own.length ? `${h4("Largest properties here")}<div class="csl-chiplist">${own
    .slice(0, 6).map((it, i) => `<button type="button" class="csl-mini" data-prop="${i}">${esc(
      it.name)} <b>${count3(it.area_km2)} km²</b></button>`).join("")}</div>` : ""}</div>`;
}

/** Fills M.detail with the card of M.st.prov (empty when no province is picked). */
export function provinceCard(M) {
  const prov = M.app.data.provinces.find((x) => x.pruid === M.st.prov);
  const p = prov && M.mil.provinces?.[prov.pruid];
  if (!prov) {
    M.detail.innerHTML = "";
  } else if (p) {
    M.detail.innerHTML = cardHtml(M, prov, p);
  } else {
    M.detail.innerHTML = `<p class="csl-empty">No Defence figures for ${esc(prov.name)}.</p>`;
  }
  if (!p) {
    return;
  }
  const own = M.insts.filter((it) => it.province === prov.pruid)
    .sort((a, b) => (b.area_km2 || 0) - (a.area_km2 || 0));
  M.detail.querySelectorAll("[data-prop]").forEach((b) => {
    const it = own[+b.dataset.prop];
    b.addEventListener("pointerenter", () => M.link.hover({ cells: new Set([it.cell]),
      label: it.name }));
    b.addEventListener("pointerleave", () => M.link.hover(null));
    b.addEventListener("click", () => flyTo(M, it));
  });
}

const LEVELS = { provinces: "Provinces and territories", cities: "Cities" };

export function veterans(M) {
  const body = section(M.el, { title: "Veterans at home", kicker: M.mil.vintage?.veterans,
    note: `${esc(M.mil.rules?.veterans || "")} A city row is the whole CMA or CA; a town that `
      + "is neither has no row." });
  let level = "provinces";
  M.vLevel = level;
  const rows = () => M.data.levels[level].rows.filter((r) => fin(r.v.veterans));
  segmented(row(body), { label: "Places", value: level, options: Object.entries(LEVELS)
    .map(([value, label]) => ({ value, label })), onChange: (v) => {
    level = v;
    M.vLevel = v;
    table.setRows(rows());
  } });
  const table = createTable(body, { caption: "Veterans", rank: true, maxHeight: 260,
    search: "Search places", rows: rows(), sort: { key: "share", dir: "desc" }, columns: [
      { key: "name", label: "Place", align: "l", width: "minmax(0,1.7fr)", value: (r) => r.name,
        html: (r) => `${esc(r.name)}${level === "cities" ? ` <span class="sub">${esc(r.sub)}`
          + "</span>" : ""}` },
      { key: "veterans", label: "Veterans", value: (r) => r.v.veterans,
        text: (r) => count3(r.v.veterans) },
      { key: "share", label: "Share", value: (r) => r.v.veterans_share,
        text: (r) => pct(r.v.veterans_share, 1), title: "Veterans ÷ residents 17+",
        bar: { max: 0.1, color: "rgba(135,150,171,.35)" } },
      { key: "serving", label: "Serving", value: (r) => r.v.serving_share,
        text: (r) => pct(r.v.serving_share, 2), title: "Serving members ÷ residents 17+" }],
    onHover: (r) => M.link.hover(r ? rowsHighlight(M.data.levels[level], [r]) : null),
    onClick: (r) => M.data.levels[level].focus(r) });
  M.vTable = table;
  body.appendChild(el("p", "csl-note", "Shares are of the table's own persons 17+ in private "
    + "households. Census divisions are not published, so the veterans map colours whole "
    + "provinces and territories."));
}

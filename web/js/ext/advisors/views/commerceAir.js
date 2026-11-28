// Commerce: the airports (Statistics Canada air traffic, placed on CanVec), ranked by passengers or
// by cargo as upstream does, and what the map shows: airport circles, trade routes, or both.
import { esc, fin } from "../core/util.js";
import { count3, int, signedPct } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { section } from "../core/view.js";
import { sizeLegend } from "../core/legends.js";
import { focusPoint, siteScale } from "../core/frame.js";
import { missingText } from "../../layers/airportMissing.js";

const AIR_COLOR = "rgba(47,164,184,.35)";
// Rank-by modes: the airports.json field each ranks and sizes by, and how it reads.
const METRIC = {
  pax: { key: "enplaned", label: "Passengers", fmt: count3, unit: "passengers enplaned" },
  cargo: { key: "cargo_t", label: "Cargo", fmt: (v) => `${count3(v)} t`,
    unit: "tonnes loaded and unloaded" },
};

function columns(T, mode) {
  const cls = T.infra.airport_classes || {}, k = METRIC[mode].key;
  const max = Math.max(1, ...T.air.map((a) => a[k] || 0));
  const col = (m) => ({ key: METRIC[m].key, label: m === "pax" ? "Boarding" : "Cargo",
    value: (a) => a[METRIC[m].key], title: METRIC[m].unit,
    text: (a) => (fin(a[METRIC[m].key]) ? METRIC[m].fmt(a[METRIC[m].key])
      : missingText(a, METRIC[m].key, false)),
    bar: m === mode ? { max, color: AIR_COLOR } : null });
  return [{ key: "name", label: "Airport", align: "l", width: "minmax(0,1.8fr)",
    value: (a) => a.name,
    html: (a) => `${esc(a.name)} <span class="sub">${esc(a.abbr)} · ${esc(cls[a.class] || "")}`
      + "</span>" },
  col("pax"), col("cargo"), changeColumn(T)];
}

/** The change cell: the signed change, else why it is missing, else blank. */
function changeText(a, change) {
  if (fin(change)) {
    return signedPct(change);
  }
  if (fin(a.enplaned) && !fin(a.enplaned_prev)) {
    return missingText(a, "enplaned_prev", false);
  }
  return "";
}

/** Passengers enplaned against the year before (upstream's change on the year). With no
 * count this year the Boarding cell says why; with no count last year this cell does. */
function changeColumn(T) {
  const prev = (T.air.find((a) => fin(a.year))?.year ?? 0) - 1;
  const ch = (a) => (fin(a.enplaned) && fin(a.enplaned_prev) && a.enplaned_prev > 0
    ? a.enplaned / a.enplaned_prev - 1 : null);
  return { key: "chg", label: `vs ${prev}`, value: ch,
    text: (a) => changeText(a, ch(a)), title: `Passengers enplaned, change on ${prev}` };
}

/** Airport circles sized by the rank-by metric; a count with no published figure draws none. */
function drawCircles(T) {
  const { key, fmt } = METRIC[T.airMode];
  const list = T.airShow === "routes" ? [] : T.air.filter((a) => fin(a[key]));
  const vMax = Math.max(1, ...T.air.map((a) => a[key] || 0));
  T.airCircles.set(list.map((a) => ({ key: a.key, x: a.x, y: a.y, value: a[key],
    color: "#2fa4b8", it: a })), { vMax });
  T.airLegend.innerHTML = list.length ? sizeLegend([vMax / 10, vMax].map(Math.round),
    (v) => 16 * Math.sqrt(v / vMax), fmt, `Circle area = ${METRIC[T.airMode].unit}`) : "";
}

function showOnMap(T, body) {
  segmented(body, { label: "On the map", value: T.airShow, options: [
    { value: "both", label: "Airports & routes" }, { value: "air", label: "Airports" },
    { value: "routes", label: "Routes only" }],
  onChange: (v) => {
    T.airShow = v;
    T.app.ui.setMapToggle?.("trade", v !== "air");
    drawCircles(T);
  } });
}

export function airports(T) {
  const infra = T.infra;
  const body = section(T.el, { title: "Airports", kicker: infra.vintage?.airports,
    note: `${esc(infra.rules?.airports || "")} A count with no published figure says why `
      + "and draws no circle." });
  // each row carries its province's abbreviation (world.json provinces): two Charlottetowns
  const abbr = new Map(T.app.data.provinces.map((p) => [p.pruid, p.abbr]));
  T.air = (infra.airports || []).map((a) => ({ ...a, key: a.id,
    abbr: abbr.get(a.province) || "" }));
  T.airMode = "pax";
  T.airShow = "both";
  T.airCircles = T.bubbles("airports", { rMax: 16, alpha: 0.5,
    tip: (b) => `<b>${esc(b.it.id)} · ${esc(b.it.name)} (${esc(b.it.abbr)})</b><br>`
      + `${METRIC[T.airMode].fmt(b.value)} ${esc(METRIC[T.airMode].unit)}`,
    onHover: (b) => T.airTable?.setHot(b ? b.key : null),
    onClick: (b) => focusPoint(T.app, b.it.x, b.it.y, siteScale(T.app, 3)) });
  segmented(body, { label: "Rank by", value: T.airMode, options: Object.entries(METRIC)
    .map(([value, m]) => ({ value, label: m.label })),
  onChange: (v) => {
    T.airMode = v;
    T.airTable.setColumns(columns(T, v), { key: METRIC[v].key, dir: "desc" });
    drawCircles(T);
  } });
  T.airTable = createTable(body, { caption: "Airports", rank: true, maxHeight: 300, rows: T.air,
    search: "Search airports", sort: { key: "enplaned", dir: "desc" },
    searchText: (a) => `${a.name} ${a.city || ""} ${a.id} ${a.abbr}`, columns: columns(T, "pax"),
    onHover: (a) => T.link.hover(a ? { cells: new Set([a.cell]), label: a.name } : null),
    onClick: (a) => focusPoint(T.app, a.x, a.y, siteScale(T.app, 3)) });
  showOnMap(T, body);
  T.airLegend = document.createElement("div");
  body.appendChild(T.airLegend);
  drawCircles(T);
  body.insertAdjacentHTML("beforeend", unplacedHtml(T));
}

/** The airports of the tables that are not drawn, each under its own `reason`. */
function unplacedHtml(T) {
  const list = T.infra.unplaced || [];
  if (!list.length) {
    return "";
  }
  const abbr = new Map(T.app.data.provinces.map((p) => [p.pruid, p.abbr]));
  const by = new Map();
  for (const u of list) {
    by.set(u.reason, [...(by.get(u.reason) || []), u]);
  }
  const group = ([why, us]) => `<p class="csl-note"><b>${esc(why)}</b>: ${us.map((u) =>
    `${esc(u.name)} (${esc(abbr.get(u.province) || "")})`).join(" · ")}</p>`;
  return `<details class="csl-more"><summary class="csl-note">${int(list.length)} airports of `
    + `the tables are not drawn: show them</summary>${[...by].map(group).join("")}</details>`;
}

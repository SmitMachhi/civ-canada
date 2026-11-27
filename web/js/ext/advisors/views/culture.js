// Culture advisor ("Keeper of Wonders"): the wonders and the rules that pick them, faith,
// wellbeing and the disasters places endure.
import { esc, fin } from "../core/util.js";
import { count3, int, money } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { mapPicker, segmented } from "../core/controls.js";
import { missing, section, sourcesHtml, tiles } from "../core/view.js";
import { el } from "../core/dom.js";
import { focusPoint, siteScale } from "../core/frame.js";
import { extendData } from "../core/extend.js";
import { disasters, events, faith, wellbeing } from "./cultureLife.js";

const measure = (w) => (w.kind === "university" ? money(w.metrics?.awards_cad)
  : `${count3(w.metrics?.visits)} visits`);

function drawWonders(C, host, rule) {
  host.innerHTML = "";
  const r = (C.won.rules || []).find((x) => x.id === rule);
  const list = C.won.wonders.filter((w) => w.rule === rule).sort((a, b) => a.rank - b.rank);
  host.insertAdjacentHTML("beforeend", `<p class="csl-note">${esc(r?.text || "")}</p>`);
  barList(host, { rank: true, ariaLabel: "Wonders", rows: list.map((w) => ({ key: w.id,
    label: w.short || w.name, value: w.kind === "university" ? w.metrics?.awards_cad
      : w.metrics?.visits, text: measure(w), w })),
  onHover: (x) => C.link.hover(x ? { cells: new Set(x.w.cells || [x.w.cell]),
    label: x.w.name } : null),
  onClick: (x) => focusPoint(C.app, x.w.x, x.w.y, siteScale(C.app, 3)) });
}

function wonders(C) {
  const body = section(C.el, { title: "Wonders", kicker: "Each chosen by a published rule",
    note: "Hover a wonder to find it on the map; click to fly there. Parks and landmarks are "
      + "ranked by Parks Canada visits, universities by federal research council awards." });
  const host = el("div");
  segmented(body, { label: "Wonders", value: "national_park", options: [
    { value: "national_park", label: "National parks" }, { value: "landmark",
      label: "Landmarks" }, { value: "research_university", label: "Universities" }],
  onChange: (v) => drawWonders(C, host, v) });
  body.appendChild(host);
  drawWonders(C, host, "national_park");
  const un = C.won.unplaced || [];
  if (un.length) {
    body.insertAdjacentHTML("beforeend", `<p class="csl-note">Not placed: ${un.map((u) =>
      `${esc(u.name)} (${esc(u.reason)})`).join(" · ")}.</p>`);
  }
}

function picker(C) {
  const row = el("div", "csl-sec csl-mapsec");
  C.el.appendChild(row);
  C.picker = mapPicker(C, row, { value: "terrain", options: [
    { value: "terrain", label: "Terrain", lens: () => null },
    { value: "faith", label: "Faith", lens: () => "faith" },
    { value: "tradition", label: "Tradition", lens: () => "faith_tradition" },
    { value: "wellbeing", label: "Wellbeing", lens: () => "wellbeing" },
    { value: "provider", label: "Health care provider", lens: () => "provider" },
    { value: "disasters", label: "Disasters", lens: () => "disasters" }] });
}

export async function mount(ctx) {
  const won = await ctx.app.loadData("wonders");
  const files = await extendData(ctx.data, ["disasters"]);
  if (!won) {
    ctx.el.innerHTML = missing("wonders.json");
    return {};
  }
  const C = { ...ctx, won };
  const dis = files.disasters, count = (k) => won.wonders.filter((w) => w.kind === k).length;
  C.el.insertAdjacentHTML("beforeend", tiles([
    { label: "National parks", value: int(count("natural")), sub: "most visited, 2025-26" },
    { label: "Landmarks", value: int(won.wonders.length - count("natural")
      - count("university")), sub: "historic sites, canals, marine areas" },
    { label: "Disaster events", value: dis ? int(dis.national?.events) : "–",
      sub: `to ${dis?.last_event || "2022"}` },
  ]));
  picker(C);
  wonders(C);
  faith(C);
  wellbeing(C);
  if (dis) {
    disasters(C, dis);
    events(C, dis);
  }
  C.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, [...won.sources, "census_religion",
    "cchs_health", "health_provider", "health_regions_2023", ...(dis?.sources || [])], [
    "Health figures are survey estimates by health region, converted to census divisions by "
      + "population; the wellbeing index is not a happiness measure.",
    "Faith is what residents of private households report, not congregation counts or "
      + "attendance.",
  ], ["Disaster declarations by area: the Canadian Disaster Database has no declaration file; "
    + "the Disasters lens counts its events by census division where their place is named.",
  "Loneliness and local amenities by census division."]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? ctx.data.levels.divisions.rowAtCell(h.cell) : null;
      C.wellTable?.setHot(r && fin(r.v.wellbeing) ? r.key : null);
      const own = h.cell >= 0 ? ctx.app.w.raw.owner[h.cell] : -1;
      C.disStacks?.setHot(own >= 0 ? ctx.app.data.provinces[own].pruid : null);
    },
  };
}

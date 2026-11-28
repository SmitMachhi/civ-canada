// Culture advisor ("Keeper of Wonders"): the wonders and the rules that pick them, faith,
// wellbeing and the disasters places endure.
import { fin } from "../core/util.js";
import { int } from "../core/fmt.js";
import { mapPicker } from "../core/controls.js";
import { missing, sourcesHtml, tiles } from "../core/view.js";
import { el } from "../core/dom.js";
import { extendData } from "../core/extend.js";
import { disasters, events, wellbeing } from "./cultureLife.js";
import { faith } from "./cultureFaith.js";
import { costs } from "./cultureCosts.js";
import { flyTo, wonders } from "./cultureWonders.js";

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

/** Map hover lights the rows and bins it falls in; a click on a wonder flies there. */
function api(C) {
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? C.data.levels.divisions.rowAtCell(h.cell) : null;
      C.wellTable?.setHot(r && fin(r.v.wellbeing) ? r.key : null);
      C.wellHist?.setHot(r && fin(r.v.wellbeing) ? C.wellHist.binOf(r.v.wellbeing)?.i ?? null
        : null);
      const own = h.cell >= 0 ? C.app.w.raw.owner[h.cell] : -1;
      C.disStacks?.setHot(own >= 0 ? C.app.data.provinces[own].pruid : null);
      C.faithProvs?.setHot(own >= 0 ? C.app.data.provinces[own].pruid : null);
      if (h.item?.kind === "wonder") {
        C.wonderBars?.setHot(h.item.data?.id ?? null);
      }
    },
    onMapClick(ev) {
      if (ev.item?.kind !== "wonder") {
        return false;
      }
      flyTo(C, C.won.wonders.find((w) => w.id === ev.item.data?.id));
      return true;
    },
  };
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
    costs(C, dis);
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
  return api(C);
}

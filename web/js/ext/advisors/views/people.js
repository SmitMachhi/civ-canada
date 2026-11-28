// People advisor ("Keeper of the Census"): growth, density, age and immigration.
import { int, signedPct, count3 } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { mapPicker, segmented } from "../core/controls.js";
import { section, sourcesHtml, tiles, h4 } from "../core/view.js";
import { topBy } from "../core/util.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";
import { growthLens } from "../core/lenses.js";
import { ageScatter, densityHistogram } from "./peopleDivisions.js";

export const CITY_MIN = 100000;

function picker(P) {
  const row = el("div", "csl-sec csl-mapsec");
  P.el.appendChild(row);
  const lens = (value, label, id) => ({ value, label, lens: () => id });
  P.picker = mapPicker(P, row, { value: "growth", options: [
    { value: "growth", label: "Growth", lens: () => growthLens(P.data, P.gLevel) },
    lens("density", "Density", "density"), lens("age", "Age", "age"),
    lens("immigrants", "Immigrants", "immigrants"), lens("terrain", "Terrain", null)] });
}

function drawGrowth(P, host) {
  host.innerHTML = "";
  const lv = P.data.levels[P.gLevel];
  const min = P.gLevel === "cities" ? CITY_MIN : 0;
  const fast = topBy(lv.rows, (r) => r.v.growth, { n: 8, min });
  const slow = topBy(lv.rows, (r) => r.v.growth, { n: 8, min, asc: true });
  const max = Math.max(...[...fast, ...slow].map((x) => Math.abs(x.v)));
  const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name,
    sub: P.gLevel === "cities" ? x.r.sub : "", value: x.v, text: signedPct(x.v),
    tone: x.v >= 0 ? "good" : "bad", row: x.r }));
  const opts = { diverging: true, max, onClick: (r) => lv.focus(r.row),
    onHover: (r) => P.link.hover(r ? rowsHighlight(lv, [r.row]) : null) };
  host.insertAdjacentHTML("beforeend", h4("Fastest growing"));
  barList(host, { ...opts, rows: mk(fast), ariaLabel: "Fastest growing" });
  host.insertAdjacentHTML("beforeend", h4(slow.every((x) => x.v < 0) ? "Shrinking"
    : "Slowest growing"));
  barList(host, { ...opts, rows: mk(slow), ariaLabel: "Slowest growing" });
}

function growth(P) {
  const yrs = (P.nat.growth_years || []).join(" to ");
  const body = section(P.el, { title: "Who is growing, who is shrinking", note: "Population "
    + `change ${yrs}: the 2021 Census count against the 2016 count on 2021 boundaries. Cities `
    + `of ${count3(CITY_MIN)}+ people.` });
  const host = el("div");
  segmented(body, { label: "Areas", value: P.gLevel, options: [{ value: "cities",
    label: "Cities" }, { value: "provinces", label: "Provinces and territories" }],
  onChange: (v) => {
    P.gLevel = v;
    drawGrowth(P, host);
    if (P.picker.value === "growth") {
      P.picker.refresh();
    }
  } });
  body.appendChild(host);
  drawGrowth(P, host);
}

export function mount(ctx) {
  const P = { ...ctx, nat: ctx.data.nat, gLevel: "cities" };
  const { cities, divisions } = ctx.data.levels;
  P.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Residents", value: count3(P.nat.population), sub: ctx.data.vintage },
    { label: `Growth ${(P.nat.growth_years || []).join("–")}`,
      value: signedPct(P.nat.growth, 2), sub: "census to census" },
    { label: "Cities", value: int(cities.rows.length),
      sub: `${int(divisions.rows.length)} census divisions` },
  ]));
  picker(P);
  growth(P);
  const hist = densityHistogram(P);
  const scatter = ageScatter(P);
  P.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ["census_profile",
    "census_population", "profile_divisions"], [
    "The growth map colours cities by their own change; grey hexes are outside them. Switch "
      + "the chart to provinces and territories to colour every hex.",
    "A division's dot shows its median age; the median of a group of divisions is not the "
      + "average of their medians.",
    "Immigrants are people who are or have been landed immigrants or permanent residents, "
      + "among residents of private households; non-permanent residents are not counted as "
      + "immigrants.",
    "Growth compares two census counts (2016 and 2021), not yearly population estimates.",
  ]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? divisions.rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      hist.setHot(r ? hist.binOf(r.v.density)?.i ?? null : null);
    },
    onEscape: () => P.clearAll?.() === true,
  };
}

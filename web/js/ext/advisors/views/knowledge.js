// Knowledge advisor ("Royal Scholar"): the Science yield, degrees and the research universities.
import { esc, fin, labourForce, ratio, topBy } from "../core/util.js";
import { count3, money, pct } from "../core/fmt.js";
import { barList, stackedBars } from "../core/bars.js";
import { mapPicker, segmented } from "../core/controls.js";
import { section, sourcesHtml, tiles } from "../core/view.js";
import { swatchLegend } from "../core/legends.js";
import { el } from "../core/dom.js";
import { extendData } from "../core/extend.js";
import { rowsHighlight } from "../core/data.js";
import { scienceLens } from "../core/lenses.js";
import { degreeScatter } from "./knowledgeDegrees.js";
import { broadband } from "./knowledgeBroadband.js";
import { researchOutput } from "./provinceOutput.js";

const CITY_MIN = 100000;
const COUNCILS = [{ key: "nserc", label: "NSERC", color: "#4a86d6" },
  { key: "sshrc", label: "SSHRC", color: "#c9a43a" },
  { key: "cihr", label: "CIHR", color: "#c46a4f" }];

function drawScience(K, host, mode) {
  host.innerHTML = "";
  const cities = K.data.levels.cities;
  const share = (r) => ratio(r.v.y_science, labourForce(r.ref));
  const ca = ratio(K.data.nat.yields?.science, labourForce(K.data.nat));
  const list = mode === "abs" ? topBy(cities.rows, (r) => r.v.y_science, { n: 12 })
    : topBy(cities.rows, share, { n: 12, min: CITY_MIN });
  barList(host, { rank: true, ariaLabel: "Science leaders", rows: list.map((x) => ({
    key: x.r.key, label: x.r.name, value: x.v, color: K.sci?.color, row: x.r,
    sub: mode === "abs" ? pct(share(x.r)) : `×${(share(x.r) / ca).toFixed(2)} Canada`,
    text: mode === "abs" ? count3(x.v) : pct(x.v) })),
  onHover: (r) => K.link.hover(r ? rowsHighlight(cities, [r.row]) : null),
  onClick: (r) => cities.focus(r.row) });
}

function science(K) {
  const body = section(K.el, { title: "The Science yield", note: `${K.sci?.description || ""} `
    + `Cities of ${count3(CITY_MIN)}+ people for the share ranking.` });
  const host = el("div");
  segmented(body, { label: "Rank by", value: "share", options: [{ value: "share",
    label: "Share of labour force" }, { value: "abs", label: "Largest labour force" }],
  onChange: (v) => drawScience(K, host, v) });
  const b = el("button", "csl-mini", "Colour the map by science labour force");
  b.type = "button";
  b.addEventListener("click", () => K.picker.set("science"));
  body.append(b, host);
  drawScience(K, host, "share");
}

function universities(K, won) {
  const unis = (won?.wonders || []).filter((w) => w.kind === "university");
  const rule = (won?.rules || []).find((r) => r.id === "research_university");
  const body = section(K.el, { title: "Research universities", note: `${rule?.text || ""} `
    + "Hover a university to find it on the map; click to fly there." });
  const g = K.app.w.grid;
  const rows = unis.map((u) => ({ key: u.id, label: u.short || u.name, parts: Object.fromEntries(
    COUNCILS.map((c) => [c.key, u.metrics?.[`${c.key}_cad`]])), total: u.metrics?.awards_cad,
  text: money(u.metrics?.awards_cad), u }));
  stackedBars(body, { rows, keys: COUNCILS, fmt: (v) => money(v), ariaLabel: "Research awards",
    onHover: (x) => K.link.hover(x ? { cells: new Set([x.row.u.cell]), label: x.row.u.name }
      : null),
    onClick: (x) => K.app.flyTo(g.cx(x.row.u.cell), g.cy(x.row.u.cell),
      (K.app.cam.fitScale || 1) * 4) });
  body.insertAdjacentHTML("beforeend", swatchLegend(COUNCILS, "Federal research council"));
}

// The ranking's caveat, naming each council's year as wonders.json gives it.
function awardsCaveat(won) {
  const y = (won?.wonders || []).find((w) => w.kind === "university")?.metrics?.years;
  const years = y ? ` (NSERC ${esc(y.nserc)}, SSHRC ${esc(y.sshrc)}, CIHR ${esc(y.cihr)}: `
    + "not one common year)" : "";
  return "Universities are ranked by the federal research council awards they received, each "
    + `council's latest published year added together${years}, not by research spending.`;
}

export async function mount(ctx) {
  const K = { ...ctx, sci: ctx.app.data.nation.yields?.find((y) => y.key === "science") };
  const files = await extendData(ctx.data, ["citizens"]);
  const won = await ctx.app.loadData("wonders");
  const n = ctx.data.nat, deg = files.citizens?.national?.education?.bachelors_plus;
  K.el.insertAdjacentHTML("beforeend", tiles([
    { label: "Science labour force", value: count3(n.yields?.science), color: K.sci?.color,
      sub: `${pct(ratio(n.yields?.science, labourForce(n)))} of the labour force` },
    { label: "Degree holders", value: fin(deg) ? pct(deg) : "–", sub: "adults 25+, bachelor's or "
      + "higher" },
    { label: "Research universities", value: String((won?.wonders || [])
      .filter((w) => w.kind === "university").length), sub: "by federal council awards" },
  ]));
  const row = el("div", "csl-sec csl-mapsec");
  K.el.appendChild(row);
  K.picker = mapPicker(K, row, { value: "bachelors", options: [
    { value: "bachelors", label: "Degrees", lens: () => "bachelors" },
    { value: "broadband", label: "Broadband 50/10", lens: () => "broadband" },
    { value: "science", label: "Science labour force", lens: () => scienceLens(ctx.data) },
    { value: "terrain", label: "Terrain", lens: () => null }] });
  science(K);
  const scatter = degreeScatter(K);
  const bbHist = broadband(K);
  universities(K, won);
  researchOutput(K);
  K.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ["census_profile", "research_revenue",
    "education_divisions", "broadband", "education_metros", ...(won?.sources || []).filter((s) =>
      /award|postsecondary|psis/.test(s))], [
    "The science labour force is counted where it lives (2021 Census) and covers whole industries "
      + "(professional, scientific and technical services and the information and cultural "
      + "industries).",
    awardsCaveat(won),
    "Broadband is where 50/10 Mbps service is available (ISED, by census division), not who "
      + "subscribes; satellite service is not counted.",
  ], ["Home internet subscriptions: the census has no internet question and no division or "
    + "city table of them exists."]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? K.lv().rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      const d = h.cell >= 0 ? K.data.levels.divisions.rowAtCell(h.cell) : null;
      bbHist.setHot(d ? bbHist.binOf(d.v.broadband)?.i ?? null : null);
    },
    onEscape: () => K.clearSel() === true,
  };
}

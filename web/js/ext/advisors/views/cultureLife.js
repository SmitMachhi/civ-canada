// Culture: wellbeing by census division (CCHS by health region, converted to divisions) and the
// Canadian Disaster Database by province.
import { esc, extent, fin } from "../core/util.js";
import { int, pct } from "../core/fmt.js";
import { stackedBars } from "../core/bars.js";
import { histogram } from "../core/histogram.js";
import { colorScale } from "../core/color.js";
import { createTable } from "../core/table.js";
import { h4, section } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { estMark } from "../../../ui/estimate.js";

const nameHtml = (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>`;

function wellHist(C, body, lens) {
  const dv = C.data.levels.divisions;
  const vals = dv.rows.filter((r) => fin(r.v.wellbeing)).map((r) => ({ key: r.key,
    v: r.v.wellbeing }));
  const color = colorScale({ type: "seq", domain: lens?.domain || extent(vals.map((d) => d.v)),
    ramp: lens?.ramp });
  body.insertAdjacentHTML("beforeend", h4("Divisions by wellbeing index").replace("</h4>",
    `${estMark(dv.field("wellbeing")?.estimate, 11)}</h4>`));
  C.wellHist = histogram(body, { bins: 30, fmt: (v) => v.toFixed(0), unitLabel: "divisions",
    values: vals,
    domain: lens?.domain ? [lens.domain[0] - 10, lens.domain[1] + 10] : undefined,
    label: "Histogram of the wellbeing index by census division", colorOf: (v) => color(v),
    markers: [{ v: 100, label: "average division" }],
    onHover: (bin) => C.link.hover(bin ? rowsHighlight(dv, bin.keys.map((k) => dv.byKey.get(k)),
      { dim: true }) : null) });
}

export function wellbeing(C) {
  const dv = C.data.levels.divisions;
  const lens = C.app.lensById?.get("wellbeing");
  const est = (k) => dv.field(k)?.estimate;
  const body = section(C.el, { title: "Wellbeing", kicker: "Canadian Community Health Survey",
    note: `${esc(lens?.description || "")} ${esc(lens?.note || "")}` });
  wellHist(C, body, lens);
  C.wellTable = createTable(body, { caption: "Wellbeing by division", rank: true,
    maxHeight: 260, search: "Search divisions", sort: { key: "index", dir: "desc" },
    rows: dv.rows.filter((r) => fin(r.v.wellbeing)), columns: [
      { key: "name", label: "Division", align: "l", width: "minmax(0,1.6fr)",
        value: (r) => r.name, html: nameHtml },
      { key: "index", label: "Index", value: (r) => r.v.wellbeing,
        text: (r) => r.v.wellbeing.toFixed(0), title: "100 = the average division",
        estimate: est("wellbeing") },
      { key: "health", label: "Fair or poor health", short: "Health fair/poor",
        value: (r) => r.v.health_fair_poor, text: (r) => pct(r.v.health_fair_poor),
        estimate: est("health_fair_poor") },
      { key: "mental", label: "Fair or poor mental health", short: "Mental fair/poor",
        value: (r) => r.v.mental_fair_poor, text: (r) => pct(r.v.mental_fair_poor),
        hideBelow: 380, estimate: est("mental_fair_poor") }],
    onHover: (r) => C.link.hover(r ? rowsHighlight(dv, [r]) : null),
    onClick: (r) => dv.focus(r) });
  const none = dv.rows.filter((r) => !fin(r.v.wellbeing)).length;
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">${int(none)} divisions have no `
    + "index (their health regions are suppressed or cover too few of their people).</p>");
}

export function disasters(C, dis) {
  const provs = C.data.levels.provinces;
  // the costs note is said once, in the Disaster costs section below
  const notes = Object.entries(dis.notes || {}).filter(([k]) => k !== "costs");
  const body = section(C.el, { title: "Disasters", kicker: dis.vintage, note: notes.map(
    ([, t]) => esc(t)).join(" ") + " Click a province to open it." });
  const groups = (dis.groups || []).map((g, i) => ({ key: g.id, label: g.id,
    color: ["#4f9a86", "#c9a43a", "#c2463d"][i] || "#999" }));
  // the bar carries the short counts; what "dead" means is said once under the bars
  const rows = provs.rows.map((r) => {
    const p = dis.provinces?.[r.key];
    return { key: r.key, label: r.name, row: r, parts: p?.by_group || {}, total: p?.events,
      text: `${int(p?.events)} · ${int(p?.dead)} dead` };
  }).filter((r) => fin(r.total)).sort((a, b) => b.total - a.total);
  C.disStacks = stackedBars(body, { rows, keys: groups, fmt: (v) => `${int(v)} events`,
    ariaLabel: "Disaster database events by province",
    onHover: (x) => C.link.hover(x ? rowsHighlight(provs, [x.row.row], { dim: true }) : null),
    onClick: (x) => provs.focus(x.row.row) });
  C.disStacks.el.style.setProperty("--vl", "9.6em");
  const n = dis.national || {};
  const dead = dis.labels?.dead ? `Each bar: events · ${esc(dis.labels.dead)}. ` : "";
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">${dead}${int(n.events)} events `
    + "in all, "
    + `${int(n.mapped)} drawn at a published point (switch on Disasters in the Map menu); `
    + `${int(n.international)} abroad and ${int(n.no_province)} with no province.</p>`);
}

/** Every event of the database, newest first; one drawn at a point lights its hex. */
export function events(C, dis) {
  const body = section(C.el, { title: "Disaster events", open: false, note: "Every event of "
    + "the Canadian Disaster Database, as published. Hover one drawn at a point to find it." });
  const rows = (dis.events || []).map((e) => ({ ...e, key: String(e.id) }));
  createTable(body, { caption: "Disaster events", rank: false, maxHeight: 300, rows,
    search: "Search events and places", sort: { key: "start", dir: "desc" },
    searchText: (e) => `${e.place} ${e.type_name} ${e.subgroup}`, columns: [
      { key: "start", label: "Start", align: "l", width: "82px", value: (e) => e.start,
        text: (e) => e.start },
      { key: "type", label: "Type", align: "l", width: "minmax(0,1fr)", value: (e) => e.type_name,
        text: (e) => e.type_name },
      { key: "place", label: "Place", align: "l", width: "minmax(0,1.4fr)", value: (e) => e.place,
        text: (e) => e.place },
      { key: "dead", label: "Dead", value: (e) => e.dead, text: (e) => (fin(e.dead)
        ? int(e.dead) : "–") }],
    onHover: (e) => C.link.hover(e && e.cell != null ? { cells: new Set([e.cell]),
      label: `${e.type_name}, ${e.start.slice(0, 4)}` } : null) });
}

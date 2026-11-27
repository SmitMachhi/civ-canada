// Culture: faith and wellbeing by census division (2021 Census religion; CCHS by health region,
// converted to divisions) and the Canadian Disaster Database by province.
import { esc, fin, topBy } from "../core/util.js";
import { count3, int, pct } from "../core/fmt.js";
import { barList, stackedBars } from "../core/bars.js";
import { createTable } from "../core/table.js";
import { section } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const nameHtml = (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>`;

export function faith(C) {
  const dv = C.data.levels.divisions;
  const lens = C.app.lensById?.get("faith_tradition");
  const body = section(C.el, { title: "Faith", kicker: "2021 Census", note: `${esc(lens?.note
    || "")} The largest religion group by division: how many divisions each leads, and how `
    + "many residents (of any faith or none) those divisions hold." });
  const cats = lens?.categories || [];
  const rows = cats.map((c) => {
    const list = dv.rows.filter((r) => r.v.faith_tradition === c.name);
    return { key: c.id, label: c.name, value: list.length, color: c.color, list,
      text: `${int(list.length)} division${list.length === 1 ? "" : "s"}`,
      sub: `home to ${count3(list.reduce((a, r) => a + (r.v.population || 0), 0))}` };
  }).filter((r) => r.value).sort((a, b) => b.value - a.value);
  barList(body, { rows, ariaLabel: "Largest religion group by division",
    onHover: (r) => C.link.hover(r ? rowsHighlight(dv, r.list, { dim: true, label: r.label })
      : null),
    onClick: () => C.picker.set("tradition") });
  const low = topBy(dv.rows, (r) => r.v.faith, { n: 5, asc: true });
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">Fewest residents reporting a `
    + `religion: ${low.map((x) => `${esc(x.r.name)} ${pct(x.v, 0)}`).join(" · ")}.</p>`);
}

export function wellbeing(C) {
  const dv = C.data.levels.divisions;
  const lens = C.app.lensById?.get("wellbeing");
  const est = (k) => dv.field(k)?.estimate;
  const body = section(C.el, { title: "Wellbeing", kicker: "Canadian Community Health Survey",
    note: `${esc(lens?.description || "")} ${esc(lens?.note || "")}` });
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
  const body = section(C.el, { title: "Disasters", kicker: dis.vintage, note: Object.values(
    dis.notes || {}).map((t) => esc(t)).join(" ") + " Click a province to open it." });
  const groups = (dis.groups || []).map((g, i) => ({ key: g.id, label: g.id,
    color: ["#4f9a86", "#c9a43a", "#c2463d"][i] || "#999" }));
  const rows = provs.rows.map((r) => ({ key: r.key, label: r.name, row: r,
    parts: dis.provinces?.[r.key]?.by_group || {}, total: dis.provinces?.[r.key]?.events,
    text: `${int(dis.provinces?.[r.key]?.events)} · ${int(dis.provinces?.[r.key]?.dead)} `
      + (dis.labels?.dead || "") }))
    .filter((r) => fin(r.total)).sort((a, b) => b.total - a.total);
  C.disStacks = stackedBars(body, { rows, keys: groups, fmt: (v) => `${int(v)} events`,
    ariaLabel: "Disaster database events by province",
    onHover: (x) => C.link.hover(x ? rowsHighlight(provs, [x.row.row], { dim: true }) : null),
    onClick: (x) => provs.focus(x.row.row) });
  const n = dis.national || {};
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">${int(n.events)} events in all, `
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

// Energy: the filter (types, minimum MW, province) and the table of mapped sites, with their
// circles on the map.
import { esc, fin } from "../core/util.js";
import { int, mw } from "../core/fmt.js";
import { sizeLegend } from "../core/legends.js";
import { createTable } from "../core/table.js";
import { chips } from "../core/controls.js";
import { row, section } from "../core/view.js";
import { closeSvg, el, glyphOf } from "../core/dom.js";
import { focusPoint, siteScale } from "../core/frame.js";

const sizeText = (G, r) => (G.isMW(r.type) && fin(r.value) ? mw(r.value) : "unranked");

export function visible(G) {
  const s = G.st;
  return G.items.filter((it) => s.on.has(it.type) && (!s.min || (G.isMW(it.type)
    && fin(it.value) && it.value >= s.min)) && (!s.prov || it.province === s.prov));
}

export const flyTo = (G, r) => focusPoint(G.app, r.x, r.y, siteScale(G.app, 3.2));

function slider(G, body) {
  const s = el("div", "csl-slider", `<label><span>Minimum size</span><input type="range"
    min="0" max="3000" step="100" value="0" aria-label="Minimum power-site capacity in MW">
    <b>Any size</b></label><p class="csl-note" hidden>Mines and oil and gas fields are hidden
    while a minimum is set: they have no published size.</p>`);
  body.appendChild(s);
  const range = s.querySelector("input");
  range.addEventListener("input", () => {
    G.st.min = +range.value;
    s.querySelector("b").textContent = G.st.min ? `≥ ${int(G.st.min)} MW` : "Any size";
    s.querySelector("p").hidden = !G.st.min;
    G.apply();
  });
}

export function filters(G) {
  const body = section(G.el, { title: "Filter the map", note: "Toggle types (Alt-click to show "
    + "only one). Power sites are drawn as circles sized by capacity; mines and fields keep "
    + "their map icons." });
  const nat = G.res.summary?.national || {};
  G.typeChips = chips(body, { label: "Resource types", items: G.groups.flatMap((g) =>
    g.types.map((t) => { const ty = G.typeById.get(t);
      return { key: t, label: ty.name, color: ty.color, icon: glyphOf(ty, 13),
        count: nat[t]?.count ?? null }; })),
  onChange: (on) => {
    G.st.on = on;
    G.apply();
  } });
  const quick = row(body);
  quick.innerHTML = G.groups.map((g) => `<button type="button" class="csl-mini"
    data-g="${g.id}">${esc(g.label)}</button>`).join("") + `<button type="button"
    class="csl-mini" data-g="all">All</button><button type="button" class="csl-mini"
    data-g="none">None</button>`;
  quick.addEventListener("click", (e) => {
    const g = e.target.closest("[data-g]")?.dataset.g;
    if (!g) {
      return;
    }
    G.st.on = typesOfGroup(G, g);
    G.typeChips.set(G.st.on);
    G.apply();
  });
  slider(G, body);
  G.provChip = row(body);
  G.provChip.addEventListener("click", (e) => {
    if (e.target.closest("[data-clear-prov]")) {
      G.setProvince(null);
    }
  });
  G.legendBox = el("div");
  body.appendChild(G.legendBox);
}

/** The set of resource types a quick button turns on: all, none, or one group's. */
function typesOfGroup(G, g) {
  if (g === "all") {
    return new Set(G.types.map((t) => t.id));
  }
  if (g === "none") {
    return new Set();
  }
  return new Set(G.groups.find((x) => x.id === g).types);
}

export function sites(G) {
  const body = section(G.el, { title: "Sites", note: "Every mapped site that passes the filters. "
    + "Hover to find it on the map; click to fly there." });
  const provOf = (p) => G.app.data.provinces.find((x) => x.pruid === p);
  const abbr = (p) => provOf(p)?.abbr || p;
  G.table = createTable(body, { caption: "Mapped resource sites", rank: true, maxHeight: 300,
    search: "Search sites, provinces, operators", rows: [], sort: { key: "value", dir: "desc" },
    searchText: (r) => `${r.name} ${r.detail || ""} ${G.typeById.get(r.type)?.name || ""} `
      + `${provOf(r.province)?.name || ""} ${abbr(r.province)}`,
    columns: [
      { key: "name", label: "Site", align: "l", width: "minmax(0,1.7fr)", value: (r) => r.name,
        html: (r) => `<span class="ic">${glyphOf(G.typeById.get(r.type), 13)}</span>`
          + esc(r.name) },
      { key: "type", label: "Type", align: "l", width: "minmax(0,1fr)",
        value: (r) => G.typeById.get(r.type)?.name, text: (r) => G.typeById.get(r.type)?.name },
      { key: "prov", label: "Prov.", align: "l", width: "46px", value: (r) => abbr(r.province),
        text: (r) => abbr(r.province) },
      { key: "value", label: "Size", width: "minmax(0,.9fr)", value: (r) => (G.isMW(r.type)
        ? r.value : null), text: (r) => sizeText(G, r), title: "Sort by capacity (MW)" }],
    onHover: (r) => {
      G.link.hover(r ? { resources: new Set([r.idx]), dimOthers: true, label: r.name } : null);
      G.circles.setHot(r ? r.key : null);
    },
    onClick: (r) => flyTo(G, r) });
}

export function chipHtml(name, n) {
  return `<span class="csl-fchip">Province: <b>${esc(name)}</b> · ${int(n)} sites<button
    type="button" data-clear-prov aria-label="Clear the province filter">${closeSvg()}</button>
    </span>`;
}

export function legend(vMax) {
  return sizeLegend([250, 1000, 4000].filter((v) => v <= vMax * 1.2),
    (v) => 24 * Math.sqrt(v / vMax), (v) => `${int(v)} MW`, "Circle area = capacity");
}

/** Each resource type, what puts a site on the map, and its source. */
export function explainer(G) {
  const body = section(G.el, { title: "What the symbols mean", open: false, note: "Each "
    + "resource type, the rule that maps it, and where the data comes from." });
  const nat = G.res.summary?.national || {};
  body.innerHTML = G.groups.map((g) => `<h4 class="csl-h4">${esc(g.label)}</h4>${g.types.map(
    (t) => {
      const ty = G.typeById.get(t), src = G.data.source(ty.source), s = nat[t] || {};
      return `<div class="csl-explain" style="--cc:${esc(ty.color)}"><span class="ic">
        ${glyphOf(ty, 22)}</span><div><b>${esc(ty.name)}</b> <span class="sub">${int(s.count
        || 0)} mapped${fin(s.value) ? ` · ${mw(s.value)}` : " · unranked"}</span>
        <p>${esc(ty.description || "")}</p><span class="src">Source: ${esc(src ? src.title
        : ty.source)}</span></div></div>`;
    }).join("")}`).join("");
}

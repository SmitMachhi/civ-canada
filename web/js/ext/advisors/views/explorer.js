// Explorer advisor ("Cartographer"): any column of the provinces and territories, the cities or
// the census divisions as a table and a scatter plot, with the selection highlighted on the map.
// Every column the files have is offered; a null is "–" in the table and left out of the plot.
import { esc } from "../core/util.js";
import { count3, fmtCell, int } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { row, section, selLine, sourcesHtml } from "../core/view.js";
import { el } from "../core/dom.js";
import { extendData } from "../core/extend.js";
import { rowsHighlight } from "../core/data.js";
import { chart, chartControls, draw } from "./explorerChart.js";

const DEFAULTS = {
  provinces: { x: "median_income", y: "unemployment", s: "population", c: "growth" },
  cities: { x: "median_income", y: "growth", s: "population", c: "unemployment" },
  divisions: { x: "income", y: "bachelors", s: "population", c: "median_age" },
};

const nameCol = (lv) => ({ key: "name", label: lv.field("name").label, align: "l",
  width: "minmax(0,1.5fr)", value: (r) => r.name,
  html: (r) => `${esc(r.name)}${r.level === "provinces" ? "" : ` <span class="sub">${esc(
    r.sub)}</span>`}` });

function columns(X) {
  const lv = X.lv();
  return [nameCol(lv), ...[...X.cols].map((k) => lv.field(k)).filter(Boolean).map((f) => ({
    key: f.key, label: f.label, title: `${f.label}: ${f.description || ""}`,
    align: f.format === "text" ? "l" : "r", value: (r) => r.v[f.key],
    text: (r) => fmtCell(f.format, r.v[f.key]) }))];
}

function picker(X, host) {
  const lv = X.lv(), groups = new Map();
  for (const f of lv.fields) {
    if (f.key === "name") continue;
    if (!groups.has(f.group)) groups.set(f.group, []);
    groups.get(f.group).push(f);
  }
  host.innerHTML = `<details class="csl-cols"><summary class="csl-mini">Columns:
    ${int(X.cols.size)} shown of ${int(lv.fields.length - 1)}</summary><div class="csl-cols-pop">
    ${[...groups].map(([g, list]) => `<fieldset>
    <legend>${esc(g)}</legend>${list.map((f) => `<label title="${esc(f.description)}"><input
    type="checkbox" value="${esc(f.key)}"${X.cols.has(f.key) ? " checked" : ""}> ${esc(f.label)}
    </label>`).join("")}</fieldset>`).join("")}</div></details>`;
  host.querySelector("details").addEventListener("change", (e) => {
    const k = e.target.value;
    if (e.target.checked) X.cols.add(k);
    else X.cols.delete(k);
    host.querySelector("summary").textContent = `Columns: ${int(X.cols.size)} shown of `
      + int(lv.fields.length - 1);
    X.table.setColumns(columns(X));
  });
}

function setLevel(X, id) {
  X.level = id;
  X.axes = { ...DEFAULTS[id] };
  X.cols = new Set(Object.values(X.axes));
  X.select(null);
  picker(X, X.pickHost);
  X.table.setColumns(columns(X), { key: X.axes.s, dir: "desc" });
  X.table.setRows(X.lv().rows);
  chartControls(X);
}

function select(X, set) {
  const lv = X.lv();
  const sel = set ? lv.rows.filter((r) => set.has(r.key)) : [];
  X.selected = sel.length ? set : null;
  X.link.base(sel.length ? rowsHighlight(lv, sel, { dim: true }) : null, { frame: sel.length > 1 });
  X.table.setSelected(X.selected);
  if (!set) X.scatter?.setSelected(null);
  X.line.set(sel.length ? `<b>${int(sel.length)}</b> ${esc(lv.label.toLowerCase())} selected · `
    + `${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))} people` : "");
}

export async function mount(ctx) {
  await extendData(ctx.data, ["military", "districts", "citizens", "disasters"]);
  const X = { ...ctx, level: "provinces" };
  X.lv = () => ctx.data.levels[X.level];
  X.hover = (r) => X.link.hover(r ? rowsHighlight(X.lv(), [r]) : null);
  X.select = (set) => select(X, set);
  const body = section(X.el, { title: "Table", note: "Pick a level and the columns to show. "
    + "Click a column to sort; hover a row to find it on the map; click it to fly there." });
  segmented(row(body), { label: "Level", value: X.level, options: [
    { value: "provinces", label: `Provinces and territories (${ctx.data.levels.provinces.rows
      .length})` }, { value: "cities", label: `Cities (${ctx.data.levels.cities.rows.length})` },
    { value: "divisions", label: `Census divisions (${ctx.data.levels.divisions.rows.length})` }],
  onChange: (v) => setLevel(X, v) });
  X.pickHost = el("div");
  body.appendChild(X.pickHost);
  X.table = createTable(body, { caption: "Explorer table", rank: true, maxHeight: 340, rows: [],
    columns: [], search: "Search names", empty: "No rows.",
    onHover: (r) => {
      X.hover(r);
      X.scatter.setHot(r ? r.key : null);
    },
    onClick: (r) => X.lv().focus(r) });
  X.line = selLine(body, () => X.select(null));
  chart(X);
  setLevel(X, X.level);
  X.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ctx.data.app.data.sources
    .map((s) => s.id), ["Each column's tooltip in the picker gives its table, vintage and "
    + "caveat. A dash is no data (suppressed, not published for that place, or not "
    + "applicable), never zero."]));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? X.lv().rowAtCell(h.cell) : null;
      X.table.setHot(r ? r.key : null);
      X.scatter.setHot(r ? r.key : null);
    },
    onEscape() {
      if (!X.selected) return false;
      X.select(null);
      return true;
    },
    redraw: () => draw(X),
  };
}

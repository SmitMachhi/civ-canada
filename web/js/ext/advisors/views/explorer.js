// Explorer advisor ("Cartographer"): any column of the provinces and territories, the cities or
// the census divisions as a filtered table and a scatter plot, highlighted on the map.
// Every column the files have is offered; a null is "–" in the table and left out of the plot.
import { esc } from "../core/util.js";
import { count3, fmtCell, int } from "../core/fmt.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { row, section, selLine, sourcesHtml } from "../core/view.js";
import { el } from "../core/dom.js";
import { estMark } from "../../../ui/estimate.js";
import { extendData } from "../core/extend.js";
import { rowsHighlight } from "../core/data.js";
import { chart, chartControls, draw } from "./explorerChart.js";
import { chips, filterBar, filtered } from "./explorerFilters.js";
import { loadState, saveState, savedAxes, savedCols } from "./explorerState.js";

const DEFAULTS = {
  provinces: { x: "median_income", y: "unemployment", s: "population", c: "growth" },
  cities: { x: "median_income", y: "growth", s: "population", c: "unemployment" },
  divisions: { x: "income", y: "bachelors", s: "population", c: "median_age" },
};
const LEVELS = Object.keys(DEFAULTS);

const nameCol = (lv) => ({ key: "name", label: lv.field("name").label, align: "l",
  width: "minmax(0,1.5fr)", value: (r) => r.name,
  html: (r) => `${esc(r.name)}${r.level === "provinces" ? "" : ` <span class="sub">${esc(
    r.sub)}</span>`}` });

function columns(X) {
  const lv = X.lv();
  return [nameCol(lv), ...[...X.cols].map((k) => lv.field(k)).filter(Boolean).map((f) => ({
    key: f.key, label: f.label, title: `${f.label}: ${f.description || ""}`, estimate: f.estimate,
    align: f.format === "text" ? "l" : "r", value: (r) => r.v[f.key],
    text: (r) => fmtCell(f.format, r.v[f.key]) }))];
}

function picker(X, host) {
  const lv = X.lv(), groups = new Map();
  for (const f of lv.fields) {
    if (f.key === "name") {
      continue;
    }
    if (!groups.has(f.group)) {
      groups.set(f.group, []);
    }
    groups.get(f.group).push(f);
  }
  host.innerHTML = `<details class="csl-cols"><summary class="csl-mini">Columns:
    ${int(X.cols.size)} shown of ${int(lv.fields.length - 1)}</summary><div class="csl-cols-pop">
    ${[...groups].map(([g, list]) => `<fieldset>
    <legend>${esc(g)}</legend>${list.map((f) => `<label title="${esc(f.description)}"><input
    type="checkbox" value="${esc(f.key)}"${X.cols.has(f.key) ? " checked" : ""}> ${esc(f.label)}
    ${estMark(f.estimate, 11)}</label>`).join("")}</fieldset>`).join("")}</div></details>`;
  host.querySelector("details").addEventListener("change", (e) => {
    const k = e.target.value;
    if (e.target.checked) {
      X.cols.add(k);
    } else {
      X.cols.delete(k);
    }
    host.querySelector("summary").textContent = `Columns: ${int(X.cols.size)} shown of `
      + int(lv.fields.length - 1);
    X.persist();
    X.table.setColumns(columns(X));
  });
}

function setLevel(X, id) {
  X.level = id;
  const saved = X.saved;
  X.axes = savedAxes(saved.axes, X.lv(), DEFAULTS[id]);
  X.cols = new Set(savedCols(saved.cols, X.lv()) || Object.values(X.axes).filter((k) =>
    typeof k === "string"));
  X.filters = X.filters.filter((f) => X.lv().field(f.key));
  picker(X, X.pickHost);
  X.filterUi();
  X.table.setColumns(columns(X), { key: X.axes.s || "population", dir: "desc" });
  chartControls(X);
  X.persist();
  X.refilter();
}

// With filters on and nothing selected, outline the rows that pass (when few enough to read).
function filterLight(X, rows) {
  const max = X.level === "divisions" ? 300 : 160;
  if (!X.filters.length || !rows.length || rows.length > max) {
    return null;
  }
  return rowsHighlight(X.lv(), rows, { dim: true, ringMax: 12 });
}

function refilter(X) {
  const rows = filtered(X), lv = X.lv();
  X.shown = rows;
  chips(X);
  X.summary.innerHTML = X.filters.length ? `<b>${int(rows.length)}</b> of ${int(lv.rows.length)}`
    + ` ${esc(lv.label.toLowerCase())} pass · ${count3(rows.reduce((a, r) => a
      + (r.v.population || 0), 0))} people` : "";
  X.select(null);
  draw(X);
}

/** The table's rows: those that pass the filters, or only the selected ones when asked. */
const tableRows = (X) => (X.onlySel && X.selected ? X.shown.filter((r) => X.selected.has(r.key))
  : X.shown);

function select(X, set) {
  const lv = X.lv();
  const sel = set ? lv.rows.filter((r) => set.has(r.key)) : [];
  X.selected = sel.length ? set : null;
  if (!X.selected) {
    X.onlySel = false;
  }
  X.link.base(sel.length ? rowsHighlight(lv, sel, { dim: true }) : filterLight(X, X.shown),
    { frame: sel.length > 1 || (!sel.length && X.filters.length > 0) });
  X.table.setRows(tableRows(X));
  X.table.setSelected(X.selected);
  if (!set) {
    X.scatter?.setSelected(null);
  }
  X.line.set(sel.length ? `<b>${int(sel.length)}</b> ${esc(lv.label.toLowerCase())} selected · `
    + `${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))} people <label
    class="csl-check"><input type="checkbox" data-only${X.onlySel ? " checked" : ""}> Only show
    the selection</label>` : "");
}

function tableSection(X) {
  const body = section(X.el, { title: "Table", note: "Pick a level, filter it and choose the "
    + "columns to show. Click a column to sort; hover a row to find it on the map; click it to "
    + "fly there. Your level, columns and chart axes are remembered on this device." });
  segmented(row(body), { label: "Level", value: X.level, options: LEVELS.map((k) => ({
    value: k, label: `${X.data.levels[k].label} (${X.data.levels[k].rows.length})` })),
  onChange: (v) => setLevel(X, v) });
  X.pickHost = el("div");
  body.appendChild(X.pickHost);
  filterBar(X, body);
  X.table = createTable(body, { caption: "Explorer table", rank: true, maxHeight: 340, rows: [],
    columns: [], search: "Search names", empty: "No rows.",
    unranked: X.data.nation.gdp_ranks?.unranked,
    onHover: (r) => {
      X.hover(r);
      X.scatter.setHot(r ? r.key : null);
    },
    onClick: (r) => X.lv().focus(r) });
  X.line = selLine(body, () => X.select(null));
  X.line.el.addEventListener("change", (e) => {
    if (!e.target.matches("[data-only]")) {
      return;
    }
    X.onlySel = e.target.checked;
    X.table.setRows(tableRows(X));
  });
}

// Upstream lenses with no Canadian source, with lenses.json's reasons.
const gaps = (app) => (app.data.lenses?.omitted || []).map((o) => `<b>${esc(o.name)}</b> lens: `
  + esc(o.reason));

export async function mount(ctx) {
  await extendData(ctx.data, ["military", "districts", "citizens", "disasters"]);
  const saved = loadState();
  const level = [ctx.params.level, saved.level].find((k) => LEVELS.includes(k)) || "provinces";
  const X = { ...ctx, level, filters: [], shown: [], saved, onlySel: false };
  X.lv = () => ctx.data.levels[X.level];
  X.hover = (r) => X.link.hover(r ? rowsHighlight(X.lv(), [r]) : null);
  X.select = (set) => select(X, set);
  X.refilter = () => refilter(X);
  X.persist = () => {
    saved.level = X.level;
    saved.axes = { ...saved.axes, [X.level]: X.axes };
    saved.cols = { ...saved.cols, [X.level]: [...X.cols] };
    saveState(saved);
  };
  tableSection(X);
  chart(X);
  setLevel(X, X.level);
  X.el.insertAdjacentHTML("beforeend", sourcesHtml(ctx.data, ctx.data.app.data.sources
    .map((s) => s.id), ["Each column's tooltip in the picker gives its table, vintage and "
    + "caveat. A dash is no data (suppressed, not published for that place, or not "
    + "applicable), never zero."], gaps(ctx.app)));
  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? X.lv().rowAtCell(h.cell) : null;
      X.table.setHot(r ? r.key : null);
      X.scatter.setHot(r ? r.key : null);
    },
    onEscape() {
      if (!X.selected) {
        return false;
      }
      X.select(null);
      return true;
    },
    redraw: () => draw(X),
  };
}

// Land: each province's or territory's land by cover type, as a table or a grid of donuts.
import { esc, fin } from "../core/util.js";
import { pct } from "../core/fmt.js";
import { donut, smallMultiples } from "../core/shares.js";
import { createTable } from "../core/table.js";
import { segmented } from "../core/controls.js";
import { row, section } from "../core/view.js";
import { el } from "../core/dom.js";
import { LAND_COLOR, LAND_KEYS, LAND_LABEL } from "../core/fields.js";
import { rowsHighlight } from "../core/data.js";

const val = (r, k) => r.v[`land_${k}`];

const comp = (r) => `<span class="csl-minibar">${LAND_KEYS.map((k) => {
  const v = val(r, k);
  return fin(v) && v > 0 ? `<i style="width:${(v * 100).toFixed(2)}%;background:${LAND_COLOR[k]}"
    title="${esc(`${LAND_LABEL[k]} ${pct(v)}`)}"></i>` : "";
}).join("")}</span>`;

const largest = (r) => LAND_KEYS.reduce((b, k) => ((val(r, k) ?? -1) > (val(r, b) ?? -1) ? k : b),
  LAND_KEYS[0]);

const colsFor = (k) => [
  { key: "name", label: "Province", align: "l", width: "minmax(0,1.2fr)", value: (r) => r.name,
    text: (r) => r.name },
  { key: "comp", label: "Land", align: "l", width: "minmax(0,1.6fr)", value: (r) => val(r, k),
    html: comp, title: `Sort by ${LAND_LABEL[k].toLowerCase()}` },
  { key: "share", label: LAND_LABEL[k], value: (r) => val(r, k),
    html: (r) => `<span class="dot" style="background:${LAND_COLOR[k]}"></span>`
      + pct(val(r, k), 0) },
  { key: "dom", label: "Largest", align: "l", width: "minmax(0,.9fr)",
    value: (r) => LAND_LABEL[largest(r)], text: (r) => LAND_LABEL[largest(r)] },
];

function drawGrid(L, host, rows, k) {
  host.innerHTML = "";
  const lv = L.data.levels.provinces;
  const sorted = [...rows].sort((a, b) => (val(b, k) ?? -1) - (val(a, k) ?? -1));
  L.grid = smallMultiples(host, { min: 92,
    items: sorted.map((r) => ({ key: r.key, label: r.v.abbr, sub: pct(val(r, k), 0), row: r })),
    render: (cell, it) => donut(cell, { interactive: false, size: 62, thickness: 12,
      parts: LAND_KEYS.map((x) => ({ key: x, label: LAND_LABEL[x], value: val(it.row, x),
        color: LAND_COLOR[x] })), center: { big: pct(val(it.row, k), 0), small: "" },
      ariaLabel: `${it.row.name}: ${LAND_KEYS.map((x) => `${LAND_LABEL[x]} `
        + pct(val(it.row, x), 0)).join(", ")}` }),
    onHover: (it) => L.link.hover(it ? rowsHighlight(lv, [it.row]) : null),
    onClick: (it) => lv.focus(it.row) });
}

export function provinceMakeup(L) {
  const lv = L.data.levels.provinces;
  const body = section(L.el, { title: "The provinces' make-up", note: "Each province's and "
    + "territory's land by cover type. Sort by any cover; hover to outline it, click to open "
    + "it." });
  const rows = lv.rows.filter((r) => LAND_KEYS.some((k) => fin(val(r, k))));
  const ctl = row(body);
  const tableHost = el("div"), gridHost = el("div");
  body.append(tableHost, gridHost);
  let sortKey = "forest", shape = "table";
  const show = () => {
    tableHost.hidden = shape !== "table";
    gridHost.hidden = shape !== "grid";
    if (shape === "grid") {
      drawGrid(L, gridHost, rows, sortKey);
    }
  };
  segmented(ctl, { label: "Sort by", value: sortKey, options: LAND_KEYS.map((k) => ({ value: k,
    label: LAND_LABEL[k] })), onChange: (k) => {
    sortKey = k;
    table.setColumns(colsFor(k), { key: "share", dir: "desc" });
    show();
  } });
  segmented(ctl, { label: "Show as", value: shape, options: [{ value: "table", label: "Table" },
    { value: "grid", label: "Grid" }], onChange: (v) => {
    shape = v;
    show();
  } });
  const table = createTable(tableHost, { caption: "Land cover by province", rank: true,
    maxHeight: 400, rows, columns: colsFor(sortKey), sort: { key: "share", dir: "desc" },
    onHover: (r) => L.link.hover(r ? rowsHighlight(lv, [r]) : null),
    onClick: (r) => lv.focus(r) });
  show();
  return { setHot: (k) => {
    table.setHot(k);
    if (shape === "grid") {
      L.grid?.setHot(k);
    }
  } };
}

// The HTML and the ordering of table.js: header cells, sorted and filtered rows, row cells.
import { esc, fin } from "./util.js";
import { caretSvg } from "./dom.js";
import { estMark } from "../../../ui/estimate.js";

export const template = (cols, rank) => `${rank ? "26px " : ""}${cols.map((c) => c.width
  || (c.align === "l" ? "minmax(0,1.6fr)" : "minmax(0,1fr)")).join(" ")}`;

export function headHtml(cols, sort, rank) {
  const th = (c) => {
    const s = sort?.key === c.key ? sort.dir : null;
    const aria = s === "asc" ? "ascending" : s === "desc" ? "descending" : "none";
    return `<span class="th ${c.align === "l" ? "l" : "r"}" role="columnheader" aria-sort="${aria}">
      <button type="button" data-sort="${esc(c.key)}" title="${esc(c.title
        || `Sort by ${c.label}`)}">${c.short ? c.short : esc(c.label)}${s ? caretSvg(s === "asc")
        : ""}</button>${estMark(c.estimate, 11)}</span>`;
  };
  return `${rank ? `<span class="th r" role="columnheader">#</span>` : ""}${cols.map(th).join("")}`;
}

const isNull = (v) => v == null || (typeof v === "number" && !fin(v));

/** Filter by the query and sort by the sort column (nulls last either way). */
export function ordered(all, cols, sort, query, searchText) {
  const q = query.trim().toLowerCase();
  const txt = searchText || ((r) => `${r.full || r.name || ""} ${r.name || ""} ${r.sub || ""}`);
  const view = q ? all.filter((r) => txt(r).toLowerCase().includes(q)) : [...all];
  const c = sort && cols.find((x) => x.key === sort.key);
  if (!c) return view;
  const dir = sort.dir === "asc" ? 1 : -1;
  const val = c.value || ((r) => r[c.key]);
  return view.sort((a, b) => {
    const va = val(a), vb = val(b);
    if (isNull(va) || isNull(vb)) return isNull(va) === isNull(vb) ? 0 : isNull(va) ? 1 : -1;
    if (typeof va === "string" || typeof vb === "string") {
      return dir * String(va).localeCompare(String(vb));
    }
    return dir * (va - vb);
  });
}

function cellHtml(c, r) {
  // r.est: {column key: estimate method ids} of a row whose value in that column is an estimate
  let inner = (c.html ? c.html(r) : esc(c.text ? c.text(r) : r[c.key] ?? "–"))
    + estMark(r.est?.[c.key], 11);
  if (c.bar) {
    const v = (c.value || ((x) => x[c.key]))(r);
    const wpc = fin(v) && c.bar.max > 0 ? Math.max(0, Math.min(1, Math.abs(v) / c.bar.max)) * 100
      : 0;
    const col = typeof c.bar.color === "function" ? c.bar.color(r) : c.bar.color;
    inner = `<span class="tbar" style="width:${wpc.toFixed(1)}%;${col
      ? `background:${esc(col)}` : ""}"></span><span class="tv">${inner}</span>`;
  }
  const named = c.key === "name" && r.name ? `${r.full || r.name}${r.sub ? `, ${r.sub}` : ""}`
    : null;
  const tip = c.tip ? c.tip(r) : c.align === "l" ? named ?? (c.text ? c.text(r) : null) : null;
  return `<span class="td ${c.align === "l" ? "l" : "r"}${c.bar ? " hasbar" : ""}" role="cell"
    ${tip ? ` title="${esc(tip)}"` : ""}>${inner}</span>`;
}

/** One absolutely placed row. s = {cols, rank, numbered, rowH, hot, sel, keyOf} */
export function rowHtml(r, i, s) {
  const k = String(s.keyOf(r));
  const cls = `csl-tr${k === String(s.hot) ? " hot" : ""}${s.sel?.has(s.keyOf(r)) ? " sel" : ""}`;
  return `<div class="${cls}" role="row" data-i="${i}" data-key="${esc(k)}" tabindex="-1"
    style="top:${i * s.rowH}px;height:${s.rowH}px">${s.rank
    ? `<span class="td r rk" role="cell">${s.numbered ? i + 1 : ""}</span>` : ""}${s.cols
    .map((c) => cellHtml(c, r)).join("")}</div>`;
}

// The HTML and the ordering of table.js: header cells, sorted and filtered rows, row cells.
import { esc, fin } from "./util.js";
import { caretSvg } from "./dom.js";
import { estMark, unrankedLabel } from "../../../ui/estimate.js";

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

// A value is an estimate when its row flags it (r.est) or its whole column is flagged
// (column `estimate`, from the field's flag).
const isEst = (c, r) => !!(r.est?.[c.key] || (Array.isArray(c.estimate)
  ? c.estimate.length : c.estimate));

/** Filter by the query and sort by the sort column: nulls last either way, and before them the
 * rows whose value in that column is an estimate (row or column flag): an estimate is never
 * ranked (estimates.json ranks). */
export function ordered(all, cols, sort, query, searchText) {
  const q = query.trim().toLowerCase();
  const txt = searchText || ((r) => `${r.full || r.name || ""} ${r.name || ""} ${r.sub || ""}`);
  const view = q ? all.filter((r) => txt(r).toLowerCase().includes(q)) : [...all];
  const c = sort && cols.find((x) => x.key === sort.key);
  if (!c) {
    return view;
  }
  const dir = sort.dir === "asc" ? 1 : -1;
  const val = c.value || ((r) => r[c.key]);
  return view.sort((a, b) => {
    const va = val(a), vb = val(b);
    if (isNull(va) || isNull(vb)) {
      return isNull(va) === isNull(vb) ? 0 : isNull(va) ? 1 : -1;
    }
    const ea = isEst(c, a), eb = isEst(c, b);
    if (ea !== eb) {
      return ea ? 1 : -1;
    }
    if (typeof va === "string" || typeof vb === "string") {
      return dir * String(va).localeCompare(String(vb));
    }
    return dir * (va - vb);
  });
}

/** The # column down a sorted view: equal values share a rank (1, 2, 2, 4); a row whose sort
 * value is null has none, and one whose sort value is an estimate (row or column flag) has "est"
 * (never a number; estimates.json ranks). */
export function rankNumbers(view, cols, sort) {
  const c = sort && cols.find((x) => x.key === sort.key);
  const val = c ? c.value || ((r) => r[c.key]) : null;
  const out = [];
  let n = 0, prev, prevRank = 0;
  for (const r of view) {
    const v = val ? val(r) : null;
    if (c && (isEst(c, r) || isNull(v))) {
      out.push(isNull(v) ? null : "est");
      continue;
    }
    n++;
    const rank = n > 1 && val && v === prev ? prevRank : n;
    out.push(rank);
    prev = v;
    prevRank = rank;
  }
  return out;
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

/** The # cell: blank under a rankless sort, else the rank, or a dash; an estimate's dash says
 * why (s.unranked, else estimates.json ranks.unranked). */
function rankCell(s, rank) {
  if (!s.numbered) {
    return `<span class="td r rk" role="cell"></span>`;
  }
  if (rank != null && rank !== "est") {
    return `<span class="td r rk" role="cell">${rank}</span>`;
  }
  const why = rank === "est" ? s.unranked || unrankedLabel() : "";
  return `<span class="td r rk" role="cell"${why ? ` title="${esc(why)}" aria-label="${esc(why)}"`
    : ""}>–</span>`;
}

/** One absolutely placed row. s = {cols, rank, numbered, rowH, hot, sel, keyOf, unranked} */
export function rowHtml(r, i, s, rank) {
  const k = String(s.keyOf(r));
  const cls = `csl-tr${k === String(s.hot) ? " hot" : ""}${s.sel?.has(s.keyOf(r)) ? " sel" : ""}`;
  return `<div class="${cls}" role="row" data-i="${i}" data-key="${esc(k)}" tabindex="-1"
    style="top:${i * s.rowH}px;height:${s.rowH}px">${s.rank ? rankCell(s, rank) : ""}${s.cols
    .map((c) => cellHtml(c, r)).join("")}</div>`;
}

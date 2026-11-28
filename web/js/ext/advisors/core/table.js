// Sortable, searchable, virtualised data table (all 293 divisions smoothly).
//
// createTable(host, opts) → {setRows, setColumns, setHot(key, scroll), setSelected, rows, destroy}
// opts: columns: [{key, label, value(row), text(row), html?(row), align: "l"|"r", width, bar?:
//   {max, color}, title?, tip?(row), short?, hideBelow?: px, rankless?: true}], rows,
//   rowKey(row) = row.key, sort: {key, dir}, maxHeight = 340, rowH = 28, search (placeholder),
//   searchText(row), rank, unranked (the # cell's tip for a row whose sort value is an
//   estimate: nation.json gdp_ranks.unranked), onHover(row|null), onClick(row), caption, empty
import { esc } from "./util.js";
import { onWidth, rafThrottle } from "./dom.js";
import { headHtml, ordered, rankNumbers, rowHtml, template } from "./tableRows.js";

function shell(host, opts) {
  const root = document.createElement("div");
  root.className = "csl-table";
  const search = opts.search ? `<div class="csl-tsearch"><input type="search"
    placeholder="${esc(opts.search)}" aria-label="${esc(opts.search)}" spellcheck="false">
    <span class="cnt"></span></div>` : "";
  root.innerHTML = `${search}<div class="csl-thead" role="row"></div>
    <div class="csl-tbody" role="rowgroup" tabindex="0"><div class="csl-tspace"></div></div>`;
  root.setAttribute("role", "table");
  root.setAttribute("aria-label", opts.caption || "Data table");
  host.appendChild(root);
  const body = root.querySelector(".csl-tbody");
  body.setAttribute("aria-label", `${opts.caption || "Table"}: arrow keys move between rows, `
    + "Enter opens one");
  return { root, head: root.querySelector(".csl-thead"), body,
    space: root.querySelector(".csl-tspace"), input: root.querySelector(".csl-tsearch input"),
    cnt: root.querySelector(".csl-tsearch .cnt") };
}

const visibleCols = (t) =>
  t.allCols.filter((c) => !c.hideBelow || !t.width || t.width >= c.hideBelow);

function renderHead(t) {
  t.d.root.style.setProperty("--cols", template(t.cols, t.opts.rank));
  t.d.head.innerHTML = headHtml(t.cols, t.sort, t.opts.rank);
}

function renderRows(t, force = false) {
  const d = t.d, rowH = t.rowH;
  const top = d.body.scrollTop, h = d.body.clientHeight || parseFloat(d.body.style.height) || 300;
  const a = Math.max(0, Math.floor(top / rowH) - 6);
  const b = Math.min(t.view.length, Math.ceil((top + h) / rowH) + 6);
  if (!force && a === t.drawn.a && b === t.drawn.b) return;
  t.drawn = { a, b };
  const s = { cols: t.cols, rank: t.opts.rank,
    numbered: !t.cols.find((c) => c.key === t.sort?.key)?.rankless,
    rowH, hot: t.hot, sel: t.sel, keyOf: t.keyOf, unranked: t.opts.unranked || "" };
  let html = "";
  for (let i = a; i < b; i++) html += rowHtml(t.view[i], i, s, t.ranks[i]);
  d.space.innerHTML = html || `<div class="csl-empty pad">${esc(t.opts.empty || "No rows.")}</div>`;
}

function compute(t) {
  const d = t.d;
  t.view = ordered(t.all, t.cols, t.sort, t.query, t.opts.searchText);
  t.ranks = rankNumbers(t.view, t.cols, t.sort);
  if (d.cnt) {
    d.cnt.textContent = `${t.view.length.toLocaleString("en-CA")} of `
      + t.all.length.toLocaleString("en-CA");
  }
  const h = Math.min(t.opts.maxHeight || 340, Math.max(t.rowH * 2, t.view.length * t.rowH + 2));
  d.body.style.height = `${h}px`;
  d.space.style.height = `${t.view.length * t.rowH}px`;
  renderRows(t, true);
}

function setHotKey(t, key, scroll) {
  const d = t.d;
  t.hot = key;
  d.space.querySelectorAll(".csl-tr.hot").forEach((n) => n.classList.remove("hot"));
  const i = key == null ? -1 : t.view.findIndex((r) => String(t.keyOf(r)) === String(key));
  if (i < 0) return;
  if (scroll) {
    const top = i * t.rowH, h = d.body.clientHeight;
    if (top < d.body.scrollTop) d.body.scrollTop = top;
    else if (top + t.rowH > d.body.scrollTop + h) d.body.scrollTop = top + t.rowH - h;
    renderRows(t, true);
  }
  d.space.querySelector(`.csl-tr[data-i="${i}"]`)?.classList.add("hot");
}

function onSort(t, e) {
  const k = e.target.closest("[data-sort]")?.dataset.sort;
  if (!k) return;
  const c = t.cols.find((x) => x.key === k);
  t.sort = t.sort?.key === k ? { key: k, dir: t.sort.dir === "desc" ? "asc" : "desc" }
    : { key: k, dir: c?.align === "l" ? "asc" : "desc" };
  renderHead(t);
  compute(t);
  t.d.head.querySelector(`[data-sort="${CSS.escape(k)}"]`)?.focus();
}

function onKey(t, e) {
  const view = t.view;
  if (!view.length) return;
  let i = view.findIndex((r) => String(t.keyOf(r)) === String(t.hot));
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    i = e.key === "ArrowDown" ? Math.min(view.length - 1, i + 1) : Math.max(0, i - 1);
    setHotKey(t, t.keyOf(view[i]), true);
    t.opts.onHover?.(view[i]);
    e.preventDefault();
    e.stopPropagation();
  } else if (e.key === "Enter" && i >= 0) {
    t.opts.onClick?.(view[i]);
    e.preventDefault();
  }
}

function bind(t) {
  const d = t.d;
  const rowAt = (e) => {
    const n = e.target.closest?.(".csl-tr");
    return n ? t.view[+n.dataset.i] : null;
  };
  const hover = (r) => {
    if (r === t.hovered) return;
    t.hovered = r;
    setHotKey(t, r ? t.keyOf(r) : null, false);
    t.opts.onHover?.(r);
  };
  d.body.addEventListener("scroll", rafThrottle(() => renderRows(t)), { passive: true });
  d.head.addEventListener("click", (e) => onSort(t, e));
  d.input?.addEventListener("input", () => {
    t.query = d.input.value;
    d.body.scrollTop = 0;
    compute(t);
  });
  d.body.addEventListener("pointermove", (e) => hover(rowAt(e)));
  d.body.addEventListener("pointerleave", () => hover(null));
  d.body.addEventListener("click", (e) => {
    const r = rowAt(e);
    if (r) t.opts.onClick?.(r);
  });
  d.body.addEventListener("keydown", (e) => onKey(t, e));
  d.body.addEventListener("blur", () => {
    if (!t.hovered) {
      setHotKey(t, null, false);
      t.opts.onHover?.(null);
    }
  });
}

function onResize(t, w) {
  t.width = w;
  const next = visibleCols(t);
  if (next.length === t.cols.length) return;
  t.cols = next;
  renderHead(t);
  renderRows(t, true);
}

export function createTable(host, opts) {
  const d = shell(host, opts);
  const t = { d, opts, rowH: opts.rowH || 28, keyOf: opts.rowKey || ((r) => r.key),
    allCols: opts.columns, width: Math.round(d.root.clientWidth) || 0, all: opts.rows || [],
    view: [], ranks: [], sort: opts.sort || null, query: "", hot: null, sel: null, hovered: null,
    drawn: { a: -1, b: -1 } };
  t.cols = visibleCols(t);
  bind(t);
  renderHead(t);
  compute(t);
  const stopW = onWidth(d.root, (w) => onResize(t, w));
  return {
    el: d.root,
    setRows(rows) {
      t.all = rows || [];
      compute(t);
    },
    setColumns(c, s) {
      t.allCols = c;
      t.cols = visibleCols(t);
      if (s !== undefined) t.sort = s;
      renderHead(t);
      compute(t);
    },
    setHot(key, scroll = true) {
      if (!t.hovered) setHotKey(t, key, scroll);
    },
    setSelected(set) {
      t.sel = set && set.size ? set : null;
      renderRows(t, true);
    },
    get rows() {
      return t.view;
    },
    destroy() {
      stopW();
      d.root.remove();
    },
  };
}

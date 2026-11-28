// The table on screen: its header, the rows in view (virtualised), the count, the hot row.
import { esc } from "./util.js";
import { headHtml, ordered, rankNumbers, rowHtml, template } from "./tableRows.js";

export function renderHead(t) {
  t.d.root.style.setProperty("--cols", template(t.cols, t.opts.rank));
  t.d.head.innerHTML = headHtml(t.cols, t.sort, t.opts.rank);
}

export function renderRows(t, force = false) {
  const d = t.d, rowH = t.rowH;
  const top = d.body.scrollTop, h = d.body.clientHeight || parseFloat(d.body.style.height) || 300;
  const a = Math.max(0, Math.floor(top / rowH) - 6);
  const b = Math.min(t.view.length, Math.ceil((top + h) / rowH) + 6);
  if (!force && a === t.drawn.a && b === t.drawn.b) {
    return;
  }
  t.drawn = { a, b };
  const s = { cols: t.cols, rank: t.opts.rank,
    numbered: !t.cols.find((c) => c.key === t.sort?.key)?.rankless,
    rowH, hot: t.hot, sel: t.sel, keyOf: t.keyOf, unranked: t.opts.unranked || "" };
  let html = "";
  for (let i = a; i < b; i++) {
    html += rowHtml(t.view[i], i, s, t.ranks[i]);
  }
  d.space.innerHTML = html || `<div class="csl-empty pad">${esc(t.opts.empty || "No rows.")}</div>`;
}

export function compute(t) {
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

export function setHotKey(t, key, scroll) {
  const d = t.d;
  t.hot = key;
  d.space.querySelectorAll(".csl-tr.hot").forEach((n) => n.classList.remove("hot"));
  const i = key == null ? -1 : t.view.findIndex((r) => String(t.keyOf(r)) === String(key));
  if (i < 0) {
    return;
  }
  if (scroll) {
    const top = i * t.rowH, h = d.body.clientHeight;
    if (top < d.body.scrollTop) {
      d.body.scrollTop = top;
    } else if (top + t.rowH > d.body.scrollTop + h) {
      d.body.scrollTop = top + t.rowH - h;
    }
    renderRows(t, true);
  }
  d.space.querySelector(`.csl-tr[data-i="${i}"]`)?.classList.add("hot");
}

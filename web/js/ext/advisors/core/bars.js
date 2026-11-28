// Hand-written bar charts (HTML; no libraries). Every chart calls opts.onHover(item | null) and
// opts.onClick(item) and returns {el, setHot(key), setSelected(key)}.
//   barList(host, opts)      horizontal bars (optionally diverging), one button per row
//   stackedBars(host, opts)  one stacked bar per row (parts by key), absolute or normalised
import { clamp, esc, fin } from "./util.js";

/** Delegated hover / focus / click on [data-key] children. */
export function wire(root, find, { onHover, onClick }) {
  let cur = null;
  const set = (item) => {
    if (item === cur) {
      return;
    }
    cur = item;
    onHover?.(item);
  };
  const at = (e) => e.target.closest("[data-key]");
  root.addEventListener("pointerover", (e) => {
    const t = at(e);
    set(t && root.contains(t) ? find(t) : null);
  });
  root.addEventListener("pointerleave", () => set(null));
  root.addEventListener("focusin", (e) => {
    const t = at(e);
    if (t) {
      set(find(t));
    }
  });
  root.addEventListener("focusout", (e) => {
    if (!root.contains(e.relatedTarget)) {
      set(null);
    }
  });
  root.addEventListener("click", (e) => {
    const t = at(e);
    if (t && root.contains(t)) {
      onClick?.(find(t), e);
    }
  });
}

export function markHot(root, key, cls = "hot") {
  root.querySelectorAll(`.${cls}`).forEach((n) => n.classList.remove(cls));
  if (key == null) {
    return null;
  }
  const nodes = root.querySelectorAll(`[data-key="${CSS.escape(String(key))}"]`);
  nodes.forEach((n) => n.classList.add(cls));
  return nodes[0] || null;
}

/** The bar's width in percent: the full track, or half of it when bars diverge. */
function barWidth(r, opts, max) {
  if (!fin(r.value)) {
    return 0;
  }
  const track = opts.diverging ? 50 : 100;
  return clamp(Math.abs(r.value) / max, 0, 1) * track;
}

/** The side a diverging bar grows from; nothing for a plain bar. */
function barSide(opts, neg) {
  if (!opts.diverging) {
    return "";
  }
  if (neg) {
    return "right:50%;";
  }
  return "left:50%;";
}

/** The opening tag: a plain list item when there is nothing to click, else a button. */
function barOpen(r, opts) {
  if (r.plain) {
    return `<div role="listitem" class="csl-bar plain"`;
  }
  const sel = r.key === opts.selected ? " sel" : "";
  return `<button type="button" role="listitem" class="csl-bar${sel}"`;
}

function barRow(r, i, opts, max) {
  const wv = barWidth(r, opts, max);
  const neg = fin(r.value) && r.value < 0;
  const bg = r.color ? `background:${esc(r.color)}` : "";
  const style = `${barSide(opts, neg)}width:${wv.toFixed(2)}%;${bg}`;
  const title = [r.full || r.label, r.sub, r.text].filter(Boolean).join(" · ");
  const tone = r.tone ? ` ${r.tone}` : "";
  // A row with nothing to click (r.plain: the reason) is a plain list item, not a button.
  const tag = r.plain ? "div" : "button";
  const open = barOpen(r, opts);
  return `${open} data-key="${esc(r.key)}" title="${esc(r.plain ? `${title}. ${r.plain}`
    : title)}">
    ${opts.rank ? `<span class="rk">${i + 1}</span>` : ""}
    ${r.icon ? `<span class="ic" aria-hidden="true">${r.icon}</span>` : ""}
    <span class="lb">${esc(r.label)}${r.sub ? ` <span class="sub">${esc(r.sub)}</span>` : ""}</span>
    <span class="vl${tone}">${esc(r.text ?? "")}</span>
    <span class="tr"><i class="${neg ? "neg" : ""}${tone}" style="${style}"></i></span></${tag}>`;
}

/**
 * rows: [{key, label, sub, value, text, color, icon (html), tone: "good"|"bad", plain: reason}]
 * opts: {diverging, max, onHover(row), onClick(row), selected, rank, compact, ariaLabel}
 */
export function barList(host, opts) {
  const rows = opts.rows || [];
  const max = opts.max ?? Math.max(1e-12, ...rows.map((r) => Math.abs(r.value) || 0));
  const root = document.createElement("div");
  root.className = `csl-bars${opts.diverging ? " div" : ""}${opts.compact ? " compact" : ""}`;
  root.setAttribute("role", "list");
  if (opts.ariaLabel) {
    root.setAttribute("aria-label", opts.ariaLabel);
  }
  root.innerHTML = rows.length ? rows.map((r, i) => barRow(r, i, opts, max)).join("")
    : `<p class="csl-empty">No data.</p>`;
  host.appendChild(root);
  const byKey = new Map(rows.map((r) => [String(r.key), r]));
  wire(root, (t) => byKey.get(t.dataset.key), opts);
  return {
    el: root,
    setHot: (key) => markHot(root, key),
    setSelected: (key) => markHot(root, key, "sel"),
  };
}

function stackRow(r, keys, denom, fmt) {
  const segs = keys.map((k) => {
    const v = r.parts[k.key];
    if (!fin(v) || v <= 0) {
      return "";
    }
    const title = `${k.label}: ${fmt ? fmt(v, k) : v}`;
    return `<i data-part="${esc(k.key)}" style="width:${((v / denom) * 100).toFixed(3)}%;
      background:${esc(k.color)}" title="${esc(title)}"></i>`;
  }).join("");
  return `<button type="button" role="listitem" class="csl-srow" data-key="${esc(r.key)}"
    aria-label="${esc(`${r.label}: ${r.text ?? ""}`)}">
    <span class="lb">${esc(r.label)}${r.sub ? ` <span class="sub">${esc(r.sub)}</span>` : ""}</span>
    <span class="st">${segs}</span><span class="vl">${esc(r.text ?? "")}</span></button>`;
}

/**
 * rows: [{key, label, sub, parts: {partKey: value}, total, text}]; keys: [{key, label, color}]
 * opts: {normalize, max, fmt(v, key), onHover({row, part}), onClick({row, part})}
 */
export function stackedBars(host, opts) {
  const rows = opts.rows || [], keys = opts.keys || [];
  const totalOf = (r) => r.total ?? keys.reduce((a, k) => a + (fin(r.parts[k.key])
    ? r.parts[k.key] : 0), 0);
  const max = opts.max ?? Math.max(1e-12, ...rows.map(totalOf));
  const root = document.createElement("div");
  root.className = "csl-stack";
  root.setAttribute("role", "list");
  if (opts.ariaLabel) {
    root.setAttribute("aria-label", opts.ariaLabel);
  }
  root.innerHTML = rows.map((r) => stackRow(r, keys, opts.normalize ? totalOf(r) || 1 : max,
    opts.fmt)).join("") || `<p class="csl-empty">No data.</p>`;
  host.appendChild(root);
  const byKey = new Map(rows.map((r) => [String(r.key), r]));
  let lastPart = null;
  const partOf = (e) => e.target.closest?.("[data-part]")?.dataset.part ?? null;
  root.addEventListener("pointermove", (e) => {
    const p = partOf(e);
    if (p === lastPart) {
      return;
    }
    lastPart = p;
    const t = e.target.closest("[data-key]");
    if (t) {
      opts.onHover?.({ row: byKey.get(t.dataset.key), part: p });
    }
  });
  wire(root, (t) => ({ row: byKey.get(t.dataset.key), part: lastPart }), {
    onHover: (x) => opts.onHover?.(x && x.row ? x : null),
    onClick: (x, e) => opts.onClick?.({ row: x.row, part: partOf(e) }),
  });
  return {
    el: root,
    setHot: (key) => markHot(root, key),
    setSelected: (key) => markHot(root, key, "sel"),
  };
}

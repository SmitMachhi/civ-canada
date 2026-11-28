// Controls for the advisor views: segmented buttons, selects, chips and the map colour picker.
import { esc } from "./util.js";
import { advIcon, el, glyphOf } from "./dom.js";

/** A segmented control. options: [{value, label}] */
export function segmented(parent, { options, value, onChange, label = "" }) {
  const g = el("div", "csl-seg");
  g.setAttribute("role", "group");
  if (label) {
    g.setAttribute("aria-label", label);
  }
  const render = () => {
    g.innerHTML = options.map((o) => `<button type="button" data-v="${esc(o.value)}"
      aria-pressed="${String(o.value) === String(value)}">${esc(o.label)}</button>`).join("");
  };
  render();
  g.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]");
    if (!b || b.dataset.v === String(value)) {
      return;
    }
    value = options.find((o) => String(o.value) === b.dataset.v)?.value ?? b.dataset.v;
    render();
    g.querySelector(`[data-v="${CSS.escape(String(value))}"]`)?.focus();
    onChange?.(value);
  });
  parent.appendChild(g);
  return {
    el: g,
    set(v) {
      value = v;
      render();
    },
    get value() {
      return value;
    },
  };
}

const optionHtml = (value) => (o) => `<option value="${esc(o.value)}"
  ${String(o.value) === String(value) ? " selected" : ""}>${esc(o.label)}</option>`;

/** A labelled <select>. options: [{value, label, group?}] */
export function selectBox(parent, { options, value, onChange, label = "", cls = "" }) {
  const wrap = el("label", `csl-select ${cls}`);
  const groups = new Map();
  for (const o of options) {
    if (!groups.has(o.group || "")) {
      groups.set(o.group || "", []);
    }
    groups.get(o.group || "").push(o);
  }
  const opt = optionHtml(value);
  const body = [...groups].map(([g, list]) => (g
    ? `<optgroup label="${esc(g)}">${list.map(opt).join("")}</optgroup>`
    : list.map(opt).join(""))).join("");
  wrap.innerHTML = `${label ? `<span>${esc(label)}</span>` : ""}<select>${body}</select>`;
  const s = wrap.querySelector("select");
  s.addEventListener("change", () => onChange?.(s.value));
  parent.appendChild(wrap);
  return {
    el: wrap,
    select: s,
    set(v) {
      s.value = v;
    },
    get value() {
      return s.value;
    },
  };
}

const chipHtml = (on) => (i) => `<button type="button" class="csl-chip" role="checkbox"
  aria-checked="${on.has(i.key)}" data-key="${esc(i.key)}"
  style="--cc:${esc(i.color || "#c9a45c")}"><i aria-hidden="true"></i>
  ${i.icon ? `<span class="ic" aria-hidden="true">${i.icon}</span>` : ""}${esc(i.label)}
  ${i.count != null ? `<span class="n">${esc(i.count)}</span>` : ""}</button>`;

/** Checkbox chips. items: [{key, label, color, icon (html), on, count}] → onChange(Set) */
export function chips(parent, { items, onChange, label = "" }) {
  const g = el("div", "csl-chips");
  g.setAttribute("role", "group");
  if (label) {
    g.setAttribute("aria-label", label);
  }
  const on = new Set(items.filter((i) => i.on !== false).map((i) => i.key));
  const render = () => {
    g.innerHTML = items.map(chipHtml(on)).join("");
  };
  render();
  g.addEventListener("click", (e) => {
    const b = e.target.closest("[data-key]");
    if (!b) {
      return;
    }
    const k = b.dataset.key;
    if (e.altKey || e.metaKey) {
      on.clear();
      on.add(k);
    } else if (on.has(k)) {
      on.delete(k);
    } else {
      on.add(k);
    }
    render();
    g.querySelector(`[data-key="${CSS.escape(k)}"]`)?.focus();
    onChange?.(new Set(on));
  });
  parent.appendChild(g);
  return {
    el: g,
    set(keys) {
      on.clear();
      for (const k of keys) {
        on.add(k);
      }
      render();
    },
  };
}

/** "Show on map" lens button (toggles a lenses.json lens). */
export function lensButton(app, lensId, label) {
  const lens = app.lensById?.get(lensId);
  if (!lens) {
    return null;
  }
  const b = el("button", "csl-lensbtn");
  b.type = "button";
  const sync = () => {
    const on = app.state.lens?.id === lensId;
    b.setAttribute("aria-pressed", String(on));
    const text = on ? `Showing the ${lens.name} lens` : label || `Show the ${lens.name} lens`;
    b.innerHTML = `${glyphOf(lens) || advIcon("layers")}<span>${esc(text)}</span>`;
  };
  sync();
  b.addEventListener("click", () => {
    app.setLens(app.state.lens?.id === lensId ? null : lensId);
    sync();
  });
  return b;
}

/**
 * "Map colour" picker: colours the map while the view is open (restored on exit by ctx.setLens).
 * options: [{value, label, lens: () => lens id | lens object | null}]. Follows lens changes made
 * elsewhere: when the map shows none of the options, no button is pressed.
 */
export function mapPicker(ctx, parent, { options, value, label = "Map" }) {
  const r = el("div", "csl-mappick");
  r.innerHTML = `<span class="k">${advIcon("layers", 13)}${esc(label)}</span>`;
  const resolve = (o) => {
    const x = o?.lens ? o.lens() : null;
    return typeof x === "string" ? ctx.app.lensById?.get(x) || null : x || null;
  };
  let busy = false;
  const pick = (v) => {
    busy = true;
    try {
      ctx.setLens(resolve(options.find((x) => x.value === v)));
    } finally {
      busy = false;
    }
  };
  const seg = segmented(r, { label: `${label} colour`, options, value, onChange: pick });
  ctx.on("lens", (lens) => {
    if (busy) {
      return;
    }
    const o = options.find((x) => resolve(x) === (lens || null));
    seg.set(o ? o.value : "__none");
  });
  parent.appendChild(r);
  pick(value);
  return {
    el: r,
    get value() {
      return seg.value;
    },
    set(v) {
      seg.set(v);
      pick(v);
    },
    refresh() {
      if (options.some((o) => o.value === seg.value)) {
        pick(seg.value);
      }
    },
  };
}

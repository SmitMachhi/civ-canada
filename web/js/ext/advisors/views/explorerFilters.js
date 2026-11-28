// Explorer: the filter builder. Pick a column, a comparison and a value (1M, 25%, 80K); each
// filter is a chip. Rows must pass every filter; a null never passes a numeric filter.
import { esc, fin } from "../core/util.js";
import { fmtShort, parseNum } from "../core/fmt.js";
import { selectBox } from "../core/controls.js";
import { closeSvg, el } from "../core/dom.js";
import { estMark } from "../../../ui/estimate.js";

const OPS = { num: [">", "≥", "<", "≤", "="], text: ["=", "contains", "≠"] };
const numeric = (f) => f && f.format !== "text";
const PRESETS = {
  provinces: [["population", "≥", 1e6, "1M+ people"]],
  cities: [["population", "≥", 1e6, "1M+ people"], ["population", "≥", 1e5, "100K+"]],
  divisions: [["population", "≥", 1e5, "100K+ people"]],
};

function test(f, fd, v) {
  if (numeric(fd)) {
    if (!fin(v)) {
      return false;
    }
    const t = f.value;
    return { ">": v > t, "≥": v >= t, "<": v < t, "≤": v <= t,
      "=": Math.abs(v - t) <= Math.abs(t) * 0.005 + 1e-9 }[f.op];
  }
  const s = String(v ?? "").toLowerCase(), t = String(f.value).toLowerCase();
  return { "=": s === t, "≠": s !== t, contains: s.includes(t) }[f.op];
}

/** The level's rows that pass every filter of X.filters. */
export function filtered(X) {
  const lv = X.lv();
  const fs = X.filters.map((f) => [f, lv.field(f.key)]).filter(([, fd]) => fd);
  return lv.rows.filter((r) => fs.every(([f, fd]) => test(f, fd, r.v[f.key])));
}

function hint(f, level) {
  if (!numeric(f)) {
    return level === "divisions" ? "e.g. Ont." : "text";
  }
  if (f.format === "pct" || f.format === "signed") {
    return "e.g. 25%";
  }
  if (f.format === "cad" || f.format === "money") {
    return "e.g. 80K";
  }
  return "e.g. 1M";
}

function builder(X, host) {
  const lv = X.lv(), fs = lv.fields;
  const fsel = selectBox(host, { label: "Filter", value: lv.field("population") ? "population"
    : fs[0].key, options: fs.map((f) => ({ value: f.key, label: f.label, group: f.group })) });
  const ops = el("select"), val = el("input"), add = el("button", "csl-mini", "Add");
  ops.setAttribute("aria-label", "Comparison");
  val.type = "text";
  val.setAttribute("aria-label", "Value");
  add.type = "button";
  const sync = () => {
    const f = lv.field(fsel.value);
    ops.innerHTML = (numeric(f) ? OPS.num : OPS.text).map((o) => `<option>${esc(o)}</option>`)
      .join("");
    val.placeholder = hint(f, X.level);
  };
  fsel.select.addEventListener("change", sync);
  sync();
  const submit = () => {
    const f = lv.field(fsel.value);
    if (!val.value.trim()) {
      return;
    }
    const v = numeric(f) ? parseNum(val.value, f.format) : val.value.trim();
    val.setCustomValidity(v == null ? "Not a number" : "");
    if (v == null) {
      return val.reportValidity();
    }
    X.filters.push({ key: f.key, op: ops.value, value: v });
    val.value = "";
    X.refilter();
  };
  add.addEventListener("click", submit);
  val.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  });
  host.append(ops, val, add);
}

function presets(X, host) {
  const P = PRESETS[X.level];
  const box = el("span", "csl-presets", P.map((p, i) => `<button type="button" class="csl-mini"
    data-preset="${i}">${esc(p[3])}</button>`).join(""));
  box.addEventListener("click", (e) => {
    const i = e.target.closest("[data-preset]")?.dataset.preset;
    if (i == null) {
      return;
    }
    const [key, op, value] = P[+i];
    X.filters = [...X.filters.filter((f) => f.key !== key), { key, op, value }];
    X.refilter();
  });
  host.appendChild(box);
}

/** The chips of X.filters into X.chips, each with its remove button. */
export function chips(X) {
  const lv = X.lv();
  X.chips.innerHTML = X.filters.map((f, i) => {
    const fd = lv.field(f.key);
    const txt = `${fd?.label || f.key} ${f.op} ${numeric(fd) ? fmtShort(fd.format, f.value)
      : f.value}`;
    return `<span class="csl-fchip">${esc(txt)}${estMark(fd?.estimate, 11)}<button
      type="button" data-rm="${i}"
      aria-label="Remove filter ${esc(txt)}">${closeSvg()}</button></span>`;
  }).join("") + (X.filters.length > 1 ? `<button type="button" class="csl-mini" data-rm="all">`
    + "Clear all</button>" : "");
}

/** The builder row and the chip bar under `parent`; rebuilt by X.filterUi() per level. */
export function filterBar(X, parent) {
  const host = el("div", "csl-fbuild");
  X.chips = el("div", "csl-row csl-filterbar");
  X.summary = el("p", "csl-note csl-summary");
  parent.append(host, X.chips, X.summary);
  X.chips.addEventListener("click", (e) => {
    const i = e.target.closest("[data-rm]")?.dataset.rm;
    if (i == null) {
      return;
    }
    X.filters = i === "all" ? [] : X.filters.filter((_, k) => k !== +i);
    X.refilter();
  });
  X.filterUi = () => {
    host.innerHTML = "";
    builder(X, host);
    presets(X, host);
  };
}

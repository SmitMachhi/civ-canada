// Explorer: "Show X on the map as a lens" buttons for the plotted columns that have a map lens,
// and a line per plotted column (label, estimate mark, unit, description) under the chart.
import { esc } from "../core/util.js";
import { el } from "../core/dom.js";
import { estMark } from "../../../ui/estimate.js";

function lensButton(X, f, lens) {
  const on = X.app.state.lens?.id === lens.id;
  const b = el("button", "csl-lensbtn", esc(on ? `Showing the ${lens.name} lens`
    : `Show ${f.label} on the map as a lens`));
  b.type = "button";
  b.setAttribute("aria-pressed", String(on));
  b.addEventListener("click", () => {
    X.app.setLens(X.app.state.lens?.id === lens.id ? null : lens.id);
    lensRow(X);
  });
  return b;
}

/** The lens buttons for the colour, Up and Across columns (one per lens) into X.lensRow. */
export function lensRow(X) {
  const lv = X.lv(), a = X.axes, host = X.lensRow;
  host.innerHTML = "";
  const seen = new Set();
  for (const k of [a.c, a.y, a.x]) {
    const f = k ? lv.field(k) : null;
    const lens = f?.lens ? X.app.lensById?.get(f.lens) : null;
    if (!lens || seen.has(lens.id)) {
      continue;
    }
    seen.add(lens.id);
    const wrap = el("span", "csl-lensitem");
    wrap.append(lensButton(X, f, lens));
    wrap.insertAdjacentHTML("beforeend", estMark(lens.estimate, 12));
    host.appendChild(wrap);
  }
  if (!seen.size) {
    host.innerHTML = `<span class="csl-note">No map lens for these columns: hover and brush `
      + "to see places on the map.</span>";
  }
}

/** One line per plotted column: what it is, with its estimate mark (the axis icons' key). */
export function fieldInfo(X) {
  const lv = X.lv(), a = X.axes;
  const keys = [...new Set([a.x, a.y, a.s, a.c].filter(Boolean))];
  X.fieldInfo.innerHTML = keys.map((k) => lv.field(k)).filter(Boolean).map((f) => `<p
    class="csl-note"><b>${esc(f.label)}</b>${estMark(f.estimate, 11)}${f.unit ? ` <span
    class="sub">${esc(f.unit)}</span>` : ""}: ${esc(f.description || "")}</p>`).join("");
}

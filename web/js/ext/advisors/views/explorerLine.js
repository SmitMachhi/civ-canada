// Explorer: the summary line under a selection.
import { esc } from "../core/util.js";
import { count3, int } from "../core/fmt.js";

/** The line's markup: the selection's size, its people and the only-show-it checkbox. */
export function selectionLine(X, lv, sel) {
  const checked = X.onlySel ? " checked" : "";
  return `<b>${int(sel.length)}</b> ${esc(lv.label.toLowerCase())} selected · `
    + `${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))} people <label
    class="csl-check"><input type="checkbox" data-only${checked}> Only show
    the selection</label>`;
}

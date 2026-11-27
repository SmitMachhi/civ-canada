// Commerce: how the drawn flows' freight moves, by mode (upstream's mode mix). A mode total that
// includes a withheld cell on any drawn route reads "$X + withheld" and draws no bar, and no
// share is printed: a percentage of a partial sum would not be true.
import { esc, fin } from "../core/util.js";
import { int } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { MODE_COLOR, cad } from "./commerceFmt.js";
import { routesHighlight, setMode } from "./commerceState.js";

function modeRows(T) {
  const routes = T.trade.routes || [];
  return (T.trade.modes || []).map((m) => {
    const sum = routes.reduce((a, r) => a + (fin(r.mode_mcad?.[m.id]) ? r.mode_mcad[m.id] : 0),
      0);
    const held = routes.some((r) => (r.withheld_modes || []).includes(m.id));
    const main = routes.filter((r) => r.top_mode === m.id).length;
    return { key: m.id, label: m.name, value: held ? null : sum, color: MODE_COLOR[m.id],
      text: held ? `${cad(sum)} + withheld` : cad(sum),
      sub: `largest published mode of ${int(main)} flow${main === 1 ? "" : "s"}` };
  });
}

export function modeMix(T, host) {
  const routes = T.trade.routes || [];
  const pub = routes.reduce((a, r) => a + r.published_mcad, 0);
  const held = routes.some((r) => !fin(r.value_mcad));
  host.insertAdjacentHTML("beforeend", `<h4 class="csl-h4">How the ${int(routes.length)} drawn `
    + `flows' freight moves, by mode (${esc(cad(pub))}${held ? " + withheld" : ""} in all)</h4>`);
  T.modeBars = barList(host, { compact: true, ariaLabel: "Drawn flows by mode",
    rows: modeRows(T),
    onHover: (row) => {
      T.setModeHot?.(row ? row.key : null);
      const list = row ? routes.filter((r) => r.top_mode === row.key) : [];
      T.link.hover(row ? routesHighlight(T, list, row.label) : null);
    },
    onClick: (row) => setMode(T, row.key) });
  host.insertAdjacentHTML("beforeend", `<p class="csl-note">Click a mode to show only the flows `
    + "whose largest published mode it is.</p>");
}

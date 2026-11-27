// Knowledge: broadband availability and degrees by census division (upstream's county table).
import { esc, fin } from "../core/util.js";
import { RAMPS, rampAt } from "../core/color.js";
import { count3, fmtShort, pct } from "../core/fmt.js";
import { histogram } from "../core/histogram.js";
import { createTable } from "../core/table.js";
import { section } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const nameHtml = (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>`;

/** The section; returns the histogram (its bin lights up when the map hovers a division). */
export function broadband(K) {
  const dv = K.data.levels.divisions;
  const bb = dv.field("broadband"), deg = dv.field("bachelors");
  const body = section(K.el, { title: "Where broadband is missing", note: "Census divisions by "
    + `${esc(bb.label.toLowerCase())}: the share of households where the service can be bought, `
    + "not who subscribes. Hover a bar to outline those divisions; the table lists them all." });
  const hist = histogram(body, { values: dv.rows.map((r) => ({ key: r.key, v: r.v.broadband })),
    bins: 30, domain: [0, 1], height: 120, fmt: (v) => fmtShort("pct", v),
    unitLabel: "divisions", label: `Census divisions by ${bb.label.toLowerCase()}`,
    colorOf: rampAt(RAMPS.seq),
    onHover: (bin) => K.link.hover(bin ? rowsHighlight(dv, bin.keys.map((k) => dv.byKey.get(k)),
      { dim: true }) : null) });
  createTable(body, { caption: "Broadband and degrees by division", rank: true, maxHeight: 240,
    search: "Search divisions", rows: dv.rows.filter((r) => fin(r.v.broadband)),
    sort: { key: "broadband", dir: "asc" }, columns: [
      { key: "name", label: "Division", align: "l", value: (r) => r.name, html: nameHtml },
      { key: "population", label: "People", value: (r) => r.v.population,
        text: (r) => count3(r.v.population) },
      { key: "broadband", label: "Broadband", title: bb.label, value: (r) => r.v.broadband,
        text: (r) => pct(r.v.broadband), bar: { max: 1, color: "rgba(74,134,214,.4)" } },
      { key: "bachelors", label: "Degrees", title: deg.label, value: (r) => r.v.bachelors,
        text: (r) => pct(r.v.bachelors) }],
    onHover: (r) => K.link.hover(r ? rowsHighlight(dv, [r]) : null),
    onClick: (r) => dv.focus(r) });
  return hist;
}

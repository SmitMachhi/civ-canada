// Culture: faith (2021 Census religion): the largest religion group by census division, and the
// provinces and territories ranked by the published share of residents reporting a religion.
import { esc, fin } from "../core/util.js";
import { count3, int, pct } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { segmented } from "../core/controls.js";
import { colorScale } from "../core/color.js";
import { section } from "../core/view.js";
import { el } from "../core/dom.js";
import { rowsHighlight } from "../core/data.js";

function traditions(C, body) {
  const dv = C.data.levels.divisions;
  const cats = C.app.lensById?.get("faith_tradition")?.categories || [];
  const rows = cats.map((c) => {
    const list = dv.rows.filter((r) => r.v.faith_tradition === c.name);
    return { key: c.id, label: c.name, value: list.length, color: c.color, list,
      text: `${int(list.length)} division${list.length === 1 ? "" : "s"}`,
      sub: `home to ${count3(list.reduce((a, r) => a + (r.v.population || 0), 0))}` };
  }).filter((r) => r.value).sort((a, b) => b.value - a.value);
  barList(body, { rows, ariaLabel: "Largest religion group by division",
    onHover: (r) => C.link.hover(r ? rowsHighlight(dv, r.list, { dim: true, label: r.label })
      : null),
    onClick: () => C.picker.set("tradition") });
}

function drawProvinces(C, host, order) {
  const provs = C.data.levels.provinces;
  const lens = C.app.lensById?.get("faith");
  const color = colorScale({ type: "seq", domain: lens?.domain || [0, 1], ramp: lens?.ramp });
  const list = provs.rows.filter((r) => fin(r.v.faith))
    .sort((a, b) => (order === "most" ? b.v.faith - a.v.faith : a.v.faith - b.v.faith));
  host.innerHTML = "";
  C.faithProvs = barList(host, { rank: true, compact: true, max: 1,
    ariaLabel: "Provinces and territories by share reporting a religion",
    rows: list.map((r) => ({ key: r.key, label: r.name, value: r.v.faith,
      text: pct(r.v.faith, 0), color: color(r.v.faith), row: r })),
    onHover: (x) => C.link.hover(x ? rowsHighlight(provs, [x.row], { dim: true }) : null),
    onClick: (x) => {
      C.picker.set("faith");
      provs.focus(x.row);
    } });
}

function provinces(C, body) {
  const row = el("div", "csl-row");
  row.insertAdjacentHTML("beforeend", `<span class="csl-note" style="margin:0">Provinces and `
    + "territories by share reporting a religion</span>");
  body.appendChild(row);
  const host = el("div");
  segmented(row, { label: "Order", value: "most", options: [{ value: "most", label: "Most" },
    { value: "fewest", label: "Fewest" }], onChange: (v) => drawProvinces(C, host, v) });
  body.appendChild(host);
  drawProvinces(C, host, "most");
}

export function faith(C) {
  const lens = C.app.lensById?.get("faith_tradition");
  const body = section(C.el, { title: "Faith", kicker: "2021 Census", note: `${esc(lens?.note
    || "")} The largest religion group by division: how many divisions each leads, and how `
    + "many residents (of any faith or none) those divisions hold." });
  traditions(C, body);
  provinces(C, body);
}

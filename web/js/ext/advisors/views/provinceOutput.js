// Province figures for the advisors: mineral shipments and crude oil (Energy and Resources) and
// university sponsored research revenue (Knowledge), from provinces.json. Province totals only;
// a withheld figure is listed as withheld, a province with no row is left out.
import { esc, fin } from "../core/util.js";
import { money } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { section } from "../core/view.js";

function bars(host, A, list, value, text, label) {
  const rows = list.filter((p) => fin(value(p))).map((p) => ({ key: p.pruid, label: p.name,
    value: value(p), text: text(p), idx: A.app.data.provinces.indexOf(p) }))
    .sort((a, b) => b.value - a.value);
  barList(host, { rows, ariaLabel: label,
    onHover: (r) => A.link.hover(r ? { provinces: new Set([r.idx]), dimOthers: true,
      label: r.label } : null) });
}

/** Energy and Resources: mineral shipments and crude oil by province or territory. */
export function resourceOutput(A) {
  const ps = A.app.data.provinces;
  const m = ps.find((p) => p.minerals)?.minerals;
  let kicker = "";
  if (m) {
    kicker = m.preliminary ? `${m.year}, preliminary` : `${m.year}`;
  }
  const body = section(A.el, { title: "Mineral shipments by province", kicker,
    note: esc(m?.note || "") });
  bars(body, A, ps, (p) => p.minerals?.total_cad, (p) => money(p.minerals.total_cad),
    "Mineral shipments by province");
  const out = (st) => ps.filter((p) => p.minerals && p.minerals.total_cad == null
    && (p.minerals.total_status === "..") === (st === "..")).map((p) => p.name);
  for (const [st, word] of [["x", "withheld"], ["..", "not available"]]) {
    if (out(st).length) {
      body.insertAdjacentHTML("beforeend", `<p class="csl-note">Total ${word}: ${esc(
        out(st).join(", "))}.</p>`);
    }
  }
  const o = ps.find((p) => p.crude_oil)?.crude_oil;
  const oil = section(A.el, { title: "Crude oil by province", kicker: o ? String(o.year) : "",
    note: esc(o?.note || "") });
  bars(oil, A, ps, (p) => p.crude_oil?.total_bpd, (p) => `${Math.round(p.crude_oil.total_bpd)
    .toLocaleString("en-CA")} b/d`, "Crude oil by province");
  oil.insertAdjacentHTML("beforeend", `<p class="csl-note">No production reported: ${esc(ps
    .filter((p) => !p.crude_oil).map((p) => p.name).join(", "))}.</p>`);
}

/** Knowledge: university sponsored research revenue by province or territory. */
export function researchOutput(A) {
  const ps = A.app.data.provinces;
  const r = ps.find((p) => p.research)?.research;
  const body = section(A.el, { title: "University research revenue by province",
    kicker: r?.year || "", note: esc(r?.note || "") });
  bars(body, A, ps, (p) => p.research?.value_cad, (p) => money(p.research.value_cad),
    "University research revenue by province");
  const none = ps.filter((p) => !p.research).map((p) => p.name);
  const w = ps.filter((p) => p.research && p.research.value_cad == null).map((p) => p.name);
  body.insertAdjacentHTML("beforeend", `<p class="csl-note">No university in the table: ${esc(
    none.join(", "))}.${w.length ? ` Withheld: ${esc(w.join(", "))}.` : ""}</p>`);
}

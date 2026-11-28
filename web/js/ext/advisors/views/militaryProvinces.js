// Military: the chart of Defence by province and territory, one measure at a time.
import { esc, fin } from "../core/util.js";
import { count3, money, pct } from "../core/fmt.js";
import { stackedBars } from "../core/bars.js";
import { segmented } from "../core/controls.js";
import { section } from "../core/view.js";
import { el } from "../core/dom.js";

const METRICS = {
  serving: { label: "Serving members", v: (p) => p.serving, fmt: count3 },
  share: { label: "Share of residents 17+", v: (p) => p.serving_share, fmt: (v) => pct(v, 2) },
  veterans: { label: "Veterans", v: (p) => p.veterans, fmt: count3 },
  vshare: { label: "Veterans share", v: (p) => p.veterans_share, fmt: (v) => pct(v, 1) },
  civilians: { label: "Defence civilians", v: (p) => p.civilians, fmt: count3 },
  va: { label: "Value added", v: (p) => p.value_added_cad, fmt: money },
  gdp: { label: "Share of GDP", key: "Defence services value added, share of GDP",
    v: (p) => p.value_added_share, fmt: (v) => pct(v, 2) },
  properties: { label: "Properties", v: (p) => p.properties, fmt: count3 },
};

function gdpNote(M) {
  const src = M.data.source("defence_gdp");
  return `Value added of Defence services as a share of all-industry GDP `
    + `(${esc(M.mil.vintage?.value_added ?? "")}).${src ? ` Source: ${esc(src.title)}, `
      + `${esc(src.publisher)}.` : ""}`;
}

function drawProvinces(M, host) {
  host.innerHTML = "";
  const m = METRICS[M.metric], provs = M.app.data.provinces;
  const rows = provs.map((p, i) => ({ key: p.pruid, label: p.name, idx: i,
    total: m.v(M.mil.provinces?.[p.pruid] || {}) })).filter((r) => fin(r.total))
    .map((r) => ({ ...r, parts: { v: r.total }, text: m.fmt(r.total) }))
    .sort((a, b) => b.total - a.total);
  const keyLabel = m.key || m.label;
  M.stacks = stackedBars(host, { rows, keys: [{ key: "v", label: keyLabel, color: "#6f91ad" }],
    fmt: m.fmt, ariaLabel: `Defence by province: ${keyLabel}`,
    onHover: (x) => M.link.hover(x ? { provinces: new Set([x.row.idx]), dimOthers: true,
      label: x.row.label } : null),
    onClick: (x) => M.setProvince(M.st.prov === x.row.key ? null : x.row.key, true) });
  if (M.st.prov) {
    M.stacks.setSelected(M.st.prov);
  }
  M.provNote.hidden = M.metric !== "gdp";
  M.provNote.innerHTML = M.metric === "gdp" ? gdpNote(M) : "";
}

export function provinces(M) {
  const r = M.mil.rules || {};
  const body = section(M.el, { title: "Defence by province and territory", note: [r.serving,
    r.civilians, r.value_added].map((t) => esc(t || "")).join(" ") + " Click one to see its "
    + "card and filter the properties to it." });
  const host = el("div");
  M.metric = "serving";
  segmented(body, { label: "Measure", value: M.metric, options: Object.entries(METRICS)
    .map(([value, m]) => ({ value, label: m.label })), onChange: (v) => {
    M.metric = v;
    drawProvinces(M, host);
  } });
  M.detail = el("div");
  M.provNote = el("p", "csl-note");
  body.append(host, M.provNote, M.detail);
  drawProvinces(M, host);
}

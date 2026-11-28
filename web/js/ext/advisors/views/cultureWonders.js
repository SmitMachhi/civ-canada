// Culture: the wonders (wonders.json), each chosen by a published rule, as bars and as markers on
// the map; hovering either finds the other, clicking either flies there.
import { esc, fin } from "../core/util.js";
import { count3, money } from "../core/fmt.js";
import { barList } from "../core/bars.js";
import { segmented } from "../core/controls.js";
import { section } from "../core/view.js";
import { el } from "../core/dom.js";
import { focusPoint, frameBox, siteScale } from "../core/frame.js";
import { hasLandmarkArt } from "../../../render/art/sites.js";

const KIND = {
  natural: { label: "Nature", color: "#6aa84f" },
  university: { label: "Universities", color: "#4a86d6" },
  monument: { label: "Landmarks", color: "#e0b54c" },
  coastal: { label: "Marine areas", color: "#2fa4b8" },
};
const RULES = [{ value: "national_park", label: "National parks" },
  { value: "landmark", label: "Landmarks" },
  { value: "research_university", label: "Universities" }];
const EDITORIAL_RULE = { value: "editorial", label: "Iconic landmarks" };
const colorOf = (w) => KIND[w.kind]?.color || "#ccc";
const ruleLabel = (id) => RULES.find((r) => r.value === id)?.label || id;

const measure = (w) => (w.kind === "university" ? money(w.metrics?.awards_cad)
  : `${count3(w.metrics?.visits)} visits`);

const drawnSites = (C) => (C.app.data.landmarks?.sites || []).filter((s) => hasLandmarkArt(s.art));
const drawnArt = (C) =>
  (C.app.data.landmarks?.wonder_art || []).filter((a) => hasLandmarkArt(a.art));

/** Flat display rows, sites then art, in list order (no ranking). */
function landmarkRows(C) {
  const sites = drawnSites(C).map((s) => ({ key: s.id, label: s.name,
    text: (s.kinds || [])[0] || "", value: 1, color: "#c8402e", w: s }));
  const art = drawnArt(C).map((a) => {
    const w = C.won.wonders.find((x) => x.id === a.wonder);
    return { key: "art:" + a.wonder, label: a.name, text: "", value: 1, color: "#c8402e", w };
  });
  return [...sites, ...art];
}

/** Fly to a wonder: frame its outline when it has one, else zoom to its point. */
export function flyTo(C, w) {
  if (!w) {
    return;
  }
  if (w.cells && w.cells.length > 2) {
    const b = C.app.highlightBounds({ cells: new Set(w.cells) });
    if (b) {
      return frameBox(C.app, b, { pad: 60, maxScale: 3 });
    }
  }
  focusPoint(C.app, w.x, w.y, siteScale(C.app, 3));
}

function drawLandmarks(C, host) {
  host.innerHTML = "";
  host.insertAdjacentHTML("beforeend",
    `<p class="csl-note">${esc(C.app.data.landmarks.editorial)}</p>`);
  const rows = landmarkRows(C);
  C.wonderBars = barList(host, { ariaLabel: "Iconic landmarks", rows: rows.map((r) => ({
    key: r.key, label: r.label, value: 1, text: r.text, color: r.color, w: r.w })),
  onHover: (x) => {
    C.link.hover(x ? { cells: new Set(x.w.cells || [x.w.cell]), label: x.w.name } : null);
    C.wonderDots.setHot(x ? x.key : null);
  },
  onClick: (x) => flyTo(C, x.w) });
  C.wonderDots.set(rows.map((r) => ({ key: r.key, x: r.w.x, y: r.w.y, value: 1,
    color: "#c8402e", landmark: true, name: r.label, it: r.w })), { vMax: 1 });
}

function drawWonders(C, host, rule) {
  if (rule === "editorial") {
    drawLandmarks(C, host);
    return;
  }
  host.innerHTML = "";
  const r = (C.won.rules || []).find((x) => x.id === rule);
  const list = C.won.wonders.filter((w) => w.rule === rule).sort((a, b) => a.rank - b.rank);
  host.insertAdjacentHTML("beforeend", `<p class="csl-note">${esc(r?.text || "")}</p>`);
  C.wonderBars = barList(host, { rank: true, ariaLabel: "Wonders", rows: list.map((w) => ({
    key: w.id, label: w.short || w.name, value: w.kind === "university" ? w.metrics?.awards_cad
      : w.metrics?.visits, text: measure(w), color: colorOf(w), w })),
  onHover: (x) => {
    C.link.hover(x ? { cells: new Set(x.w.cells || [x.w.cell]), label: x.w.name } : null);
    C.wonderDots.setHot(x ? x.key : null);
  },
  onClick: (x) => flyTo(C, x.w) });
  C.wonderDots.set(list.filter((w) => fin(w.x) && fin(w.y)).map((w) => ({ key: w.id, x: w.x,
    y: w.y, value: 1, color: colorOf(w), it: w })), { vMax: 1 });
}

function markers(C) {
  C.wonderDots = C.bubbles("wonders", { rMax: 9, minR: 9, alpha: 0.28,
    tip: (b) => (b.landmark ? `<b>${esc(b.name)}</b>`
      : `<b>${esc(b.it.name)}</b><br>${esc(ruleLabel(b.it.rule))} #${b.it.rank} · `
        + esc(measure(b.it))),
    onHover: (b) => C.wonderBars?.setHot(b ? b.key : null),
    onClick: (b) => flyTo(C, b.it) });
}

function legend(C) {
  const kinds = Object.entries(KIND).filter(([k]) => C.won.wonders.some((w) => w.kind === k));
  const parts = kinds.map(([, v]) => `<i class="dot" style="background:${v.color}"></i>`
    + `${esc(v.label)}`);
  if (landmarkRows(C).length) {
    parts.push(`<i class="dot" style="background:#c8402e"></i>Iconic landmarks`);
  }
  return `<p class="csl-note">Map markers: ${parts.join(" · ")}.</p>`;
}

export function wonders(C) {
  const body = section(C.el, { title: "Wonders", kicker: "Each chosen by a published rule",
    note: "Hover a wonder to find it on the map; click to fly there. Parks and landmarks are "
      + "ranked by Parks Canada visits, universities by federal research council awards." });
  markers(C);
  const host = el("div");
  const hasLandmarks = landmarkRows(C).length > 0;
  segmented(body, { label: "Wonders", value: "national_park",
    options: hasLandmarks ? [...RULES, EDITORIAL_RULE] : RULES,
    onChange: (v) => drawWonders(C, host, v) });
  body.appendChild(host);
  drawWonders(C, host, "national_park");
  body.insertAdjacentHTML("beforeend", legend(C));
  const un = C.won.unplaced || [];
  if (un.length) {
    body.insertAdjacentHTML("beforeend", `<p class="csl-note">Not placed: ${un.map((u) =>
      `${esc(u.name)} (${esc(u.reason)})`).join(" · ")}.</p>`);
  }
}

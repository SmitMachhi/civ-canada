// The lens legend: a ramp with ticks over a histogram of hex values, or a row of category
// swatches, with the lens's description, note and source. D is the dock state initLensDock makes.
import { esc } from "../../format.js";
import { lensScale } from "../../world.js";
import { rampColor, parseHex } from "../../color.js";
import { icon, glyph } from "../icon.js";
import { same, setBand, wireScale } from "./band.js";
import { formatLensTick } from "./format.js";
import { estMark } from "../estimate.js";

export const BINS = 40;

function histogram(D, lens) {
  if (D.histCache.has(lens.id)) return D.histCache.get(lens.id);
  const counts = new Array(BINS).fill(0);
  const t = lensScale(lens);
  const owner = D.w.raw.owner;
  let n = 0;
  for (let i = 0; i < lens.values.length; i++) {
    const v = lens.values[i];
    if (v == null || owner[i] < 0) continue;
    const tv = t(v);
    if (!Number.isFinite(tv)) continue;
    counts[Math.max(0, Math.min(BINS - 1, Math.floor(tv * BINS)))]++;
    n++;
  }
  const h = { counts, n, max: Math.max(1, ...counts) };
  D.histCache.set(lens.id, h);
  return h;
}

function sourceLine(D, lens) {
  const src = D.sources.find((s) => s.id === lens.source);
  const name = src ? (src.publisher && src.title.length > 44 ? src.publisher : src.title)
    : lens.source;
  const vintage = src?.vintage || D.lensFile?.vintage || "";
  return [name, vintage].filter(Boolean).map(esc).join(" · ");
}

// Categorical lenses (format "category"): values are indices into lens.categories, whose colours
// are the ramp stops (domain [0, n-1], linear), so world.js colours them exactly. The legend is a
// row of swatches; clicking one shows only that category (the same band mechanism as the
// histogram).
export const isCategorical = (l) => l?.format === "category" && Array.isArray(l.categories)
  && l.categories.length > 0;
export const catBand = (l, k) => {
  const n = l.categories.length;
  if (n < 2) return [-Infinity, Infinity];
  const h = 0.5 / (n - 1);
  return [k === 0 ? -Infinity : k / (n - 1) - h, k === n - 1 ? Infinity : k / (n - 1) + h];
};
function catCounts(D, l) {
  const key = `cat:${l.id}`;
  if (D.histCache.has(key)) return D.histCache.get(key);
  const counts = new Array(l.categories.length).fill(0);
  const owner = D.w.raw.owner;
  for (let i = 0; i < l.values.length; i++) {
    const v = l.values[i];
    if (v == null || owner[i] < 0) continue;
    const k = Math.round(v);
    if (k >= 0 && k < counts.length) counts[k]++;
  }
  D.histCache.set(key, counts);
  return counts;
}
const noteHtml = (l) => (l.note ? `<div class="lg-note">${esc(l.note)}</div>` : "");

/** The legend head (glyph, name, expand and close buttons), description and note. */
function headHtml(D, l) {
  const x = D.legendExpanded;
  return `
      <div class="lg-head"><span class="lg-ic">${glyph(l, 18)}</span>`
    + `<span class="title">${esc(l.name)}${estMark(l.estimate, 14)}</span>
        <button class="icon-btn lg-more" aria-expanded="${x}" aria-label="Show the full legend" `
    + `title="Details">${x ? "−" : "+"}</button>
        <button class="icon-btn lg-close" aria-label="Turn the lens off (back to terrain)" `
    + `title="Back to terrain">${icon("close", "✕", { size: 11 })}</button></div>
      <div class="desc">${esc(l.description || l.unit || "")}</div>
      ${noteHtml(l)}`;
}

/** The close and expand buttons of a freshly rendered legend. */
function wireHead(D) {
  const { legend } = D;
  legend.querySelector(".lg-close").onclick = () => D.opts.onPick(null);
  legend.classList.toggle("expanded", D.legendExpanded);
  legend.querySelector(".lg-more").onclick = () => {
    // Beside a docked dashboard the legend is a compact strip; this expands it (and remembers it
    // for the session).
    D.legendExpanded = !D.legendExpanded;
    renderLegend(D);
  };
}

function renderCategoricalLegend(D, l) {
  const { legend } = D;
  const counts = catCounts(D, l);
  const sw = l.categories.map((c, k) => `<button type="button" class="lg-cat" data-k="${k}" `
    + `aria-pressed="false"
        title="${esc(c.description || c.name)} (${counts[k]} hexes)">`
    + `<i style="background:${esc(c.color || l.ramp[k] || "#888")}"></i>`
    + `<span>${esc(c.name)}</span></button>`).join("");
  legend.hidden = false;
  legend.innerHTML = `${headHtml(D, l)}
      <div class="lg-cats" role="group" aria-label="${esc(l.name)} categories: click one to show `
    + `only it">${sw}</div>
      <div class="lg-meta"><span class="src">${sourceLine(D, l)}</span></div>
      <div class="lg-hint" aria-live="polite">Click a category to show only it</div>`;
  wireHead(D);
  legend.querySelector(".lg-cats").onclick = (e) => {
    const b = e.target.closest(".lg-cat");
    if (!b) return;
    const nb = catBand(l, +b.dataset.k);
    setBand(D, same(nb, D.band) ? null : nb);
  };
}

/** The ramp legend's body under the head: scale, ticks, unit, meta line and hint. */
function scaleHtml(D, l) {
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((t, k) => `<span style="left:${t * 100}%;transform:translateX(-${t * 100}%)">`
      + `${esc(formatLensTick(l, t, k))}</span>`)
    .join("");
  const hib = l.higher_is === "good" ? `<span class="hib good">▲ Higher is better</span>`
    : l.higher_is === "bad" ? `<span class="hib bad">▲ Higher is worse</span>` : "";
  return `
      <div class="lg-scale" role="slider" tabindex="0" aria-label="Highlight a range of `
    + `${esc(l.name)} values. Hover or drag; arrow keys move the highlight, Escape clears it."
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
        <canvas class="lg-hist" aria-hidden="true"></canvas>
        <div class="ramp" style="background:linear-gradient(90deg, ${l.ramp.map(esc).join(",")})">`
    + `<div class="band-mark" hidden></div></div>
      </div>
      <div class="ticks">${ticks}</div>
      ${l.unit ? `<div class="lg-unit">${esc(l.unit)}</div>` : ""}
      <div class="lg-meta">${hib}<span class="src">${l.unit ? esc(l.unit) + " · " : ""}`
    + `${sourceLine(D, l)}</span></div>
      <div class="lg-hint" aria-live="polite">`
    + "Hover or drag the scale to show only that range</div>";
}

export function renderLegend(D) {
  const { legend, active: l } = D;
  if (!l) {
    legend.hidden = true;
    legend.innerHTML = "";
    return;
  }
  if (isCategorical(l)) return renderCategoricalLegend(D, l);
  legend.hidden = false;
  legend.innerHTML = headHtml(D, l) + scaleHtml(D, l);
  wireHead(D);
  wireScale(D, legend.querySelector(".lg-scale"));
  drawHist(D);
}

export function drawHist(D) {
  const { active, band } = D;
  const cv = D.legend.querySelector(".lg-hist");
  if (!cv || !active) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = cv.clientWidth || 256, cssH = cv.clientHeight || 38;
  if (cv.width !== Math.round(cssW * dpr)) cv.width = Math.round(cssW * dpr);
  if (cv.height !== Math.round(cssH * dpr)) cv.height = Math.round(cssH * dpr);
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!active.ramp) return;
  ctx.clearRect(0, 0, cssW, cssH);
  const h = histogram(D, active);
  const stops = active.ramp.map(parseHex);
  const bw = cssW / BINS;
  for (let b = 0; b < BINS; b++) {
    const c = h.counts[b];
    if (!c) continue;
    const tc = (b + 0.5) / BINS;
    const hh = Math.max(1.5, Math.sqrt(c / h.max) * (cssH - 2));
    const inBand = !band || (tc >= band[0] && tc <= band[1]);
    const [r, g, bl] = rampColor(stops, tc);
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${inBand ? 1 : 0.22})`;
    ctx.fillRect(b * bw + 0.5, cssH - hh, Math.max(1, bw - 1), hh);
  }
  ctx.fillStyle = "rgba(201,164,92,.45)";
  ctx.fillRect(0, cssH - 1, cssW, 1);
}

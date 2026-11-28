// The City View's map legend (a schematic note): one line (swatch · NAME · N hexes · ⓘ); the ⓘ
// opens the key and the note on the schematic districts. On desktop the "districts are schematic"
// line stays visible while folded; on phones only the one line shows. Whether it is open is
// remembered in localStorage.
import { icon } from "../../ui/icon.js";
import { esc } from "../../format.js";
import { estMark } from "../../ui/estimate.js";

const LEGEND_KEY = "cityview.legendOpen";

/** The viewer's saved choice: true / false, or null when they have not chosen yet. */
export function readLegendOpen() {
  try {
    const v = localStorage.getItem(LEGEND_KEY);
    if (v === "1" || v === "0") {
      return v === "1";
    }
  } catch { /* storage blocked */ }
  return null;
}

function create(V) {
  const el = document.createElement("div");
  el.className = "panel cv-maplegend";
  el.setAttribute("role", "note");
  el.addEventListener("click", (e) => {
    if (!e.target.closest(".cv-ml-i")) {
      return;
    }
    V.legendOpen = !el.classList.contains("open");
    try {
      localStorage.setItem(LEGEND_KEY, V.legendOpen ? "1" : "0");
    } catch { /* storage blocked */ }
    setLegendOpen(V, V.legendOpen);
  });
  document.body.appendChild(el);
  return el;
}

function legendHtml(m, col, n) {
  return `
      <div class="cv-ml-t"><i class="cv-ml-sw" style="--sc:${col}"></i>`
    + `<b title="${esc(m.city.full || m.city.name)}">${esc(m.city.name)}</b>`
    + `<span class="cv-ml-k">· ${n} hex${n === 1 ? "" : "es"}</span>`
    + `<button type="button" class="cv-ml-i" aria-controls="cv-ml-body" title="Map key">i</button>`
    + `</div>
      <div class="cv-ml-sch">${icon("layers", "▦", { size: 11 })}`
    + `District positions are schematic</div>
      <div class="cv-ml-body" id="cv-ml-body">
        <div class="cv-ml-r"><span class="cv-ml-pill">${icon("pop", "•", { size: 11 })}`
    + `${estMark(m.residentsEstimate, 11)}</span>residents per hex</div>
        <div class="cv-ml-r"><span class="cv-ml-pill">`
    + `${icon("l-developed", "▦", { size: 11 })}%</span>`
    + `main land use</div>
        <div class="cv-ml-r"><span class="cv-ml-hex" aria-hidden="true"></span>`
    + `districts: real specialisations <small>(2021 Census)</small></div>
        <p class="cv-ml-n">The districts are real (industries with a high share of the city's `
    + "employed "
    + `residents), but their positions are schematic: they are not where the jobs are.</p>
      </div>`;
}

export function updateLegend(V, m) {
  const { cv } = V;
  if (!cv.legend) {
    cv.legend = create(V);
  }
  const col = `rgb(${m.provinceRGB.map((v) => v | 0).join(",")})`;
  const n = m.footprint.length;
  cv.legend.setAttribute("aria-label", `${m.city.name} on the map`);
  cv.legend.innerHTML = legendHtml(m, col, n);
  setLegendOpen(V, V.legendOpen ?? false);
}

function setLegendOpen(V, open) {
  const el = V.cv.legend;
  if (!el) {
    return;
  }
  el.classList.toggle("open", open);
  const b = el.querySelector(".cv-ml-i");
  if (b) {
    b.setAttribute("aria-expanded", open ? "true" : "false");
    b.setAttribute("aria-label", open ? "Hide the map key" : "Show the map key");
  }
}

// Art gallery: every piece of tile art side by side, drawn by the REAL art modules (render/art/*,
// icons.js, banners.js), so an artist's change shows up on reload. Serve web/ with
// `uv run python -m pipeline serve` and open /dev/art.html.
//
// Sections (one file each in gallery/): terrain specimens (cover × relief at four zoom tiers), a
// synthetic landscape rendered by map.js drawStatic (coast, lake, river, borders, cities), city
// tiles by population, water pieces, the static map layers (roads, rail, ports, airports, forts,
// ranges, wonders, trade) on the landscape, every site glyph, citizen figures, every icon,
// banners. Everything is synthetic except the banners, which use real cities from
// data/cities.json.
import { terrainArtStats } from "../js/render/art/terrain.js";
import { renderBanners } from "./gallery/banners.js";
import { renderCitizens } from "./gallery/citizens.js";
import { renderCities } from "./gallery/cities.js";
import { renderIcons } from "./gallery/icons.js";
import { renderLandmarks } from "./gallery/landmarks.js";
import { renderLayers } from "./gallery/layers.js";
import { renderScene } from "./gallery/scene.js";
import { renderSites } from "./gallery/sites.js";
import { renderTerrain } from "./gallery/terrain.js";
import { DPR, opts } from "./gallery/ui.js";
import { renderWater } from "./gallery/water.js";

const STEPS = [
  renderLandmarks, renderTerrain, renderScene, renderCities, renderWater, renderLayers,
  renderSites, renderCitizens, renderIcons, renderBanners,
];

async function renderAll() {
  const main = document.getElementById("gallery");
  main.innerHTML = '<p class="muted" id="status">Rendering…</p>';
  const t0 = performance.now();
  for (const step of STEPS) {
    try {
      await step();
    } catch (err) {
      console.error(err);
      const msg = `${step.name} failed: ${String(err.message || err)}`;
      main.insertAdjacentHTML("beforeend", `<p class="err">${msg}</p>`);
    }
  }
  const ts = terrainArtStats();
  const mb = ((ts.pixels || 0) * 4) / 1e6;
  document.getElementById("status").textContent = `Rendered in `
    + `${Math.round(performance.now() - t0)} ms · device pixel ratio ${DPR} · terrain sprites: `
    + `${ts.count ?? "?"} (${mb.toFixed(1)} MB, ${Math.round(ts.painted || 0)} ms painting). `
    + "Edit render/art/*.js or icons.js and press Reload art.";
}

const bind = (id, fn) => document.getElementById(id).addEventListener("change", (e) => {
  fn(e.target.checked);
  renderAll();
});
bind("opt-outline", (v) => (opts.outline = v));
bind("opt-light", (v) => document.body.classList.toggle("light", v));
bind("opt-lod", (v) => (opts.lodLabels = v));
document.getElementById("btn-reload").addEventListener("click", () => location.reload());
renderAll();

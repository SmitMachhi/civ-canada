// The province panel's power-plant section: provinces.json `energy` (every plant of the NACEI
// files plus every wind project), or a plain line when no file lists a plant there (null).
import { esc } from "../format.js";

const NAME = {
  nuclear: "Nuclear", hydro: "Hydro", pumped_storage: "Pumped storage", coal_plant: "Coal",
  gas_plant: "Natural gas", oil_plant: "Oil", biomass_plant: "Biomass", solar: "Solar",
  tidal: "Tidal", other_source: "Other source", wind: "Wind",
};
const mw = (v) => (v == null ? "–"
  : `${Number(v).toLocaleString("en-CA", { maximumFractionDigits: 1 })} MW`);

export function energySection(e) {
  if (!e) {
    return {
      title: "Power plants",
      html: `<p class="muted">No figure: neither the NACEI plant files nor the wind turbine `
        + "database list a plant here. Plants that burn fuel and are under 100 MW are in neither "
        + "file.</p>",
    };
  }
  const rows = Object.entries(e.by_type).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => {
      const n = e.plants[k];
      const what = (k === "wind" ? "project" : "plant") + (n === 1 ? "" : "s");
      return `<div class="stat-row"><span>${esc(NAME[k] || k)}</span>`
        + `<span><b>${mw(v)}</b> <span class="muted">· ${n} ${what}</span></span></div>`;
    });
  return {
    title: `Power plants · ${mw(e.total)}`,
    html: `${rows.join("")}<p class="muted">${esc(e.note)}</p>`,
  };
}

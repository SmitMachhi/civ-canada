// The trailer stage's City View: each city's model and highlight, and its border animation
// on trailer time.
import { buildModel, placeDistricts } from "../../js/ext/cityView/model.js";
import { cityDistricts } from "../../js/ext/cityView/districts.js";

// The City View of a city, built once: its model with its districts placed, and its highlight.
export function cityViews(app, data, cvLayer) {
  const cache = new Map(); // id → {city, model, highlight}
  return (id) => {
    if (cache.has(id)) {
      return cache.get(id);
    }
    const city = app.cityById.get(id);
    if (!city) {
      throw new Error(`no city ${id}`);
    }
    const m = buildModel(app, city);
    m.cityList = data.cities;
    m.landColor = cvLayer.landColor;
    placeDistricts(m, cityDistricts(data.districts, id));
    const highlight = {
      cells: new Set(m.footprint), resources: new Set(m.sites.map((s) => s.index)), dimOthers: true,
      color: `rgb(${m.provinceRGB.map((v) => v | 0).join(",")})`,
    };
    const v = { city, model: m, highlight };
    cache.set(id, v);
    return v;
  };
}

// The City View border animation runs on performance.now() from set(); here it follows trailer time
// instead: the layer is re-opened every frame with its clock started view.cityAnimMs ago (default:
// long settled).
export function openCity(cvLayer, cv, view) {
  cvLayer.set(null);
  if (!cv) {
    return;
  }
  const realNow = performance.now;
  const t0 = realNow.call(performance) - (view.cityAnimMs ?? 1e7);
  performance.now = () => t0;
  try { cvLayer.set(cv.model); } finally { performance.now = realNow; }
}

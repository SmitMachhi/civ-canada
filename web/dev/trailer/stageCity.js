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

// The City View border animation runs on performance.now(); here it follows trailer time instead.
// The layer is re-opened every frame with its clock started view.cityAnimMs ago (default: long
// settled), then drawn by draw() with the clock held still, so that how long a frame takes to
// draw (a lot longer at 4K) never moves the animation.
export function runCity(cvLayer, cv, view, draw) {
  cvLayer.set(null);
  if (!cv) {
    return draw();
  }
  const realNow = performance.now;
  const now = realNow.call(performance);
  try {
    performance.now = () => now - (view.cityAnimMs ?? 1e7);
    cvLayer.set(cv.model);
    performance.now = () => now;
    return draw();
  } finally {
    performance.now = realNow;
  }
}

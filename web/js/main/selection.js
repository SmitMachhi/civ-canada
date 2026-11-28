// Selection: the selected city or province, its panel, the screen-reader announcement, the map's
// aria-label and the "select" event.
import { hideTooltip } from "../ui/tooltip.js";
import { focusCity, focusProvince } from "./framing.js";

function announce(text) {
  const announceEl = document.getElementById("announce");
  announceEl.textContent = "";
  setTimeout(() => (announceEl.textContent = text), 30);
}

export const provinceName = (c, idx) => {
  return c.provinces?.[idx]?.name || c.w.raw.provinces[idx]?.name || "Province";
};

export function describeCanvas(c) {
  const { state } = c;
  const parts = [
    "Hex map of Canada",
    state.lens ? `coloured by the ${state.lens.name} lens` : "showing terrain",
  ];
  if (state.selectedCity) {
    parts.push(`${state.selectedCity.name} selected`);
  } else if (state.selectedProvince != null) {
    parts.push(`${provinceName(c, state.selectedProvince)} selected`);
  }
  c.canvas.setAttribute("aria-label", parts.join(", "));
}

const panelCtx = (c) => ({
  w: c.w, nation: c.nation, provinces: c.provinces, cities: c.cities,
  onClose: () => clearSelection(c),
  onPedia: () => c.pedia.open("Yields"),
  onProvince: (idx) => selectProvince(c, idx, { fly: true }),
  onCity: (city) => selectCity(c, city, { fly: true }),
});

export function selectCity(c, city, { fly = true } = {}) {
  if (!city) {
    return clearSelection(c);
  }
  c.state.selectedCity = city;
  c.state.selectedProvince = null;
  c.app.panels.city(city, panelCtx(c));
  if (fly && city.cell != null) {
    focusCity(c, city);
  }
  announce(`${city.name} selected. ${city.full || ""}`);
  afterSelect(c);
}

export function selectProvince(c, idx, { fly = false } = {}) {
  if (idx == null || !c.w.raw.provinces[idx]) {
    return clearSelection(c);
  }
  c.state.selectedCity = null;
  c.state.selectedProvince = idx;
  c.app.panels.province(idx, panelCtx(c));
  if (fly) {
    focusProvince(c, idx);
  }
  announce(`${provinceName(c, idx)} selected.`);
  afterSelect(c);
}

export function clearSelection(c) {
  const { state } = c;
  const had = state.selectedCity || state.selectedProvince != null;
  state.selectedCity = null;
  state.selectedProvince = null;
  c.app.panels.close();
  if (had) {
    announce("Selection closed.");
  }
  afterSelect(c);
}

function afterSelect(c) {
  const { state } = c;
  hideTooltip();
  describeCanvas(c);
  c.requestDraw();
  c.url.schedule();
  const sp = state.selectedProvince;
  const sig = selectionSig(state, sp);
  if (sig === c.lastSelSig) {
    return;
  }
  c.lastSelSig = sig;
  c.events.emit("select", selectionEvent(c, sp));
}

function selectionSig(state, sp) {
  if (state.selectedCity) {
    return `c${state.selectedCity.id}`;
  }
  if (sp != null) {
    return `s${sp}`;
  }
  return "";
}

function selectionEvent(c, sp) {
  const { state } = c;
  if (state.selectedCity) {
    return { kind: "city", city: state.selectedCity };
  }
  if (sp != null) {
    return {
      kind: "province", index: sp, province: c.provinces?.[sp] ?? null, info: c.w.raw.provinces[sp],
    };
  }
  return null;
}

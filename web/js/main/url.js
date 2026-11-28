// The core keys of the URL hash: what read() writes (lens, selection, camera) and how apply()
// restores a view from a link, Back or Forward.
import { provinceIndex } from "../world.js";
import { createHashState } from "../app/api.js";
import { fitScale, homeView } from "./home.js";
import { setLens } from "./lens.js";
import { selectCity, selectProvince, clearSelection } from "./selection.js";

// #province= takes a PRUID ("24"), an abbreviation in any case, with or without dots ("Que.",
// "PEI"), a postal code ("QC") or a name ("Quebec").
// Links keep the form they were opened with; the app itself writes the PRUID.
function provinceFromHash(c, ref) {
  const t = String(ref ?? "").trim();
  return t ? provinceIndex(c.w, t.replace(/[_+]/g, " ")) : -1;
}

export function createUrl(c) {
  c.provinceHashRef = null; // {idx, raw}: the #province value the current selection came from
  return createHashState({
    // A flight is not "busy": read() reports its destination. Pans and wheel zooms are, until
    // they settle.
    busy: () => c.cam.moving && !c.cam.flight && !c.held.size,
    read: () => readHash(c),
    apply: (p, opts) => applyHash(c, p, opts),
  });
}

function selectionHash(c) {
  const { state } = c;
  const ref = c.provinceHashRef;
  if (state.selectedCity) {
    return { city: state.selectedCity.id };
  }
  if (state.selectedProvince == null) {
    return {};
  }
  if (ref && ref.idx === state.selectedProvince) {
    return { province: ref.raw };
  }
  return { province: c.w.raw.provinces[state.selectedProvince]?.pruid };
}

function cameraHash(c) {
  const { cam } = c;
  if (!c.userMoved) {
    return null;
  }
  if (cam.flight) {
    return [cam.flight.x1, cam.flight.y1, Math.log2(cam.flight.s1 / fitScale(c))];
  }
  return [cam.x, cam.y, Math.log2(cam.scale / fitScale(c))];
}

function readHash(c) {
  const { state } = c;
  return {
    lens: state.lens?.id || null,
    ...selectionHash(c),
    // at = [x km, y km, log2(scale / home-fit scale)]; during a flight, where it will land.
    at: cameraHash(c),
  };
}

function applyHash(c, p, { initial }) {
  const { state, cam } = c;
  const lens = p.lens ? c.lensById.get(p.lens) || null : null;
  if (lens !== state.lens || state.band) {
    setLens(c, lens);
  }
  if (lens) {
    c.dock.remember(lens.id);
  }
  const city = p.city ? c.cities.find((x) => x.id === p.city) : null;
  const sIdx = p.province ? provinceFromHash(c, p.province) : -1;
  c.provinceHashRef = sIdx >= 0 ? { idx: sIdx, raw: p.province } : null;
  if (city) {
    if (city !== state.selectedCity) {
      selectCity(c, city, { fly: !p.at });
    }
  } else if (sIdx >= 0) {
    if (sIdx !== state.selectedProvince) {
      selectProvince(c, sIdx, { fly: !p.at });
    }
  } else if (state.selectedCity || state.selectedProvince != null) {
    clearSelection(c);
  }
  if (p.at) {
    const [x, y, z] = p.at;
    const s = cam.clampScale(fitScale(c) * 2 ** z);
    if (initial) {
      cam.stop();
      cam.x = x;
      cam.y = y;
      cam.scale = s;
      cam.clamp();
    } else {
      cam.flyTo(x, y, s, 650);
    }
    c.userMoved = true;
  } else if (!initial && !city && sIdx < 0) {
    const h = homeView(c);
    cam.flyTo(h.x, h.y, h.s, 650);
    c.userMoved = false;
  }
  c.requestDraw();
}

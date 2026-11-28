// Tile colours: the terrain view (cover blended with its mixture, elevation tint, relief, hill
// shading, fog on foreign land) and the lens view (a value ramp, dimmed outside a band).
import { hash01 } from "../hex.js";
import { elevColor, OCEAN_DEEP } from "../terrain.js";
import { css, mix, shade, desaturate, rampColor, parseHex } from "../color.js";
import { FOREIGN } from "./owner.js";

// pct group → the cover id whose colour represents it (for blending mixed cells).
const PCT_COVER = { forest: 3, crop: 7, tundra: 12, grass: 5, shrub: 4, wetland: 8, developed: 9 };

function landRGB(w, i) {
  const { elev } = w.raw;
  const cv = w.cover[i];
  let c = cv > 0 && w.coverRGB[cv] ? w.coverRGB[cv] : elevColor(elev[i]);
  if (cv > 0 && w.pct) {
    // Blend a little of the cell's mixture, so a farm cell with 40% forest reads greener than a
    // pure one.
    let tot = 0, r = 0, g = 0, b = 0;
    for (const [key, id] of Object.entries(PCT_COVER)) {
      const p = w.pct[key]?.[i] || 0;
      const col = w.coverRGB[id];
      if (!p || !col) {
        continue;
      }
      tot += p; r += col[0] * p; g += col[1] * p; b += col[2] * p;
    }
    if (tot > 0) {
      c = mix(c, [r / tot, g / tot, b / tot], 0.3);
    }
  }
  if (cv > 0) {
    // Subtle elevation tint: high country goes dustier and paler.
    const t = Math.max(0, Math.min(1, (elev[i] - 300) / 2800));
    c = mix(c, [176, 160, 128], t * 0.28);
  }
  const rel = w.relief[i];
  if (rel >= 2) {
    c = mix(c, rel === 3 ? [200, 204, 208] : [128, 116, 102], rel === 3 ? 0.45 : 0.32);
  } else if (rel === 1) {
    c = shade(c, -0.05);
  }
  return c;
}

function terrainRGB(w, i) {
  const { elev, owner } = w.raw;
  const wt = w.water[i];
  if (wt) {
    const base = w.waterRGB[wt] || w.waterRGB[1];
    if (wt === 1) {
      return mix(base, OCEAN_DEEP, Math.min(1, Math.max(0, -elev[i] / 4000)));
    }
    if (wt === 2) {
      return shade(base, Math.max(-0.08, Math.min(0.06, (elev[i] + 100) / 1500)));
    }
    return base;
  }
  let c = landRGB(w, i);
  c = shade(c, (hash01(i, 7) - 0.5) * 0.08 + w.shadeK[i]);
  // fog of war
  if (owner[i] === FOREIGN) {
    c = mix(shade(desaturate(c, 0.6), -0.3), [70, 82, 96], 0.25);
  }
  return c;
}

/**
 * Terrain-view colour ([r, g, b]) of every cell. Recompute (and re-apply the lens) after changing
 * the cell arrays or w.shadeK of a prepared world, e.g. in the art gallery's synthetic worlds.
 */
export function terrainColors(w) {
  const rgb = [];
  for (let i = 0; i < w.grid.size; i++) {
    rgb.push(terrainRGB(w, i));
  }
  return rgb;
}

export const NO_DATA_CSS = "#55534d";
const NO_DATA = parseHex(NO_DATA_CSS);
const DIM_RGB = [36, 42, 52];

export function lensScale(lens) {
  const [d0, d1] = lens.domain;
  if (lens.scale === "log") {
    const l0 = Math.log(d0), l1 = Math.log(d1);
    return (v) => (Math.log(Math.max(v, 1e-9)) - l0) / (l1 - l0);
  }
  return (v) => (v - d0) / (d1 - d0);
}

// Sets w.rgb / w.colors for the terrain view (lens = null) or a lens. `band` = [t0, t1] in
// normalised lens units (0..1 along the ramp): cells whose value falls outside it are dimmed, and
// w.dim[i] is set.
export function applyLens(w, lens, band = null) {
  const n = w.grid.size;
  const rgb = new Array(n);
  const dim = new Uint8Array(n);
  if (!lens) {
    for (let i = 0; i < n; i++) {
      rgb[i] = w.terrainColors[i];
    }
  } else {
    const stops = lens.ramp.map(parseHex);
    const t = lensScale(lens);
    const { owner } = w.raw;
    for (let i = 0; i < n; i++) {
      const base = w.terrainColors[i];
      if (owner[i] < 0) {
        rgb[i] = w.water[i] ? base : shade(desaturate(base, 0.7), -0.2);
        continue;
      }
      const v = lens.values[i];
      const tv = v == null ? null : t(v);
      let c = tv == null ? NO_DATA : rampColor(stops, tv);
      if (band && (tv == null || tv < band[0] || tv > band[1])) {
        // Out of band: mostly grey, pushed toward a cool slate so it recedes like fog rather than
        // turning muddy.
        c = mix(desaturate(c, 0.92), DIM_RGB, 0.66);
        dim[i] = 1;
      }
      rgb[i] = shade(c, w.shadeK[i] * 0.6);
    }
  }
  w.rgb = rgb;
  w.dim = band ? dim : null;
  w.colors = rgb.map((c) => css(c));
}

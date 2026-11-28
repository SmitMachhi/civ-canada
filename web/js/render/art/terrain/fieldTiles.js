// The two cropland pattern tiles, painted in km: an irregular patchwork of lots and concessions,
// and the square sections of the prairie survey grid.
import { css, shade } from "../../../color.js";
import { rng } from "../sprites.js";
import { treeLine } from "./crowns.js";
import { C, pickWeighted } from "./paint.js";

export const FIELD_T = 256; // km per pattern tile (about six hexes across, so the repeat is hidden)

// Crop colours (corn, soy, wheat, stubble, ploughed earth, hay) and their weights.
const CROPS = [
  ["#7f9f3c", 3], ["#94b04a", 2.5], ["#6c8c36", 2], ["#d8b84f", 2.5], ["#e2c86c", 1.5],
  ["#c9a446", 1.2], ["#d9cc98", 1], ["#a97f50", 1], ["#8d6a45", 0.8], ["#b4bf62", 1.2],
].map(([c, wgt]) => [C(c), wgt]);

const CROP_W = CROPS.map((c) => c[1]);

const LANE_COLOUR = "#a18f5d"; // lanes, road allowances and field margins

/**
 * One seamless tile of irregular fields (dpx = device px per km): lanes between fields, furrows,
 * windbreaks.
 */
export function paintPatchworkTile(g, dpx) {
  const r = rng(4021);
  const T = FIELD_T, px = 1 / dpx;
  g.fillStyle = LANE_COLOUR;
  g.fillRect(0, 0, T, T);
  const lane = Math.max(0.35, px * 0.9);
  const furrows = dpx >= 1.6;
  const breaks = [];
  for (let x = 0; x < T; ) {
    let cw = 13 + r() * 15;
    if (T - x - cw < 9) {
      cw = T - x;
    }
    for (let y = 0; y < T; ) {
      let rh = 9 + r() * 19;
      if (T - y - rh < 8) {
        rh = T - y;
      }
      // Some fields are split into two strips along their long side.
      const split = r() < 0.28 ? 2 : 1;
      for (let k = 0; k < split; k++) {
        const vert = cw > rh;
        const fx = vert ? x + (cw / split) * k : x, fy = vert ? y : y + (rh / split) * k;
        const fw = vert ? cw / split : cw, fh = vert ? rh : rh / split;
        paintField(g, r, fx + lane / 2, fy + lane / 2, fw - lane, fh - lane, px, furrows);
      }
      if (r() < 0.07) {
        breaks.push([x, y + rh, cw, true]);
      }
      y += rh;
    }
    if (r() < 0.2) {
      breaks.push([x + cw, r() * T * 0.6, 30 + r() * 60, false]);
    }
    x += cw;
  }
  if (dpx >= 1.2) {
    windbreaks(g, breaks, 0.42, px);
  }
}

// Squares per tile side: 256 km / 26 = 9.85 km, about a survey township (six miles).
const SECTIONS = 26;

function sectionSplit(t) {
  if (t < 0.4) {
    return 1;
  }
  return t < 0.75 ? 2 : 4;
}

// Field k of n in a section, as [u, v, width, height] in section units.
function sectionRect(n, k, vert) {
  if (n === 4) {
    return [k % 2, k >> 1, 0.5, 0.5];
  }
  if (n === 2) {
    return vert ? [k, 0, 0.5, 1] : [0, k, 1, 0.5];
  }
  return [0, 0, 1, 1];
}

/**
 * One seamless tile of the prairie survey grid: equal squares between straight road allowances,
 * each sown whole, in two half strips or in four quarters, with shelterbelts along a few roads.
 */
export function paintSectionTile(g, dpx) {
  const r = rng(4027);
  const T = FIELD_T, px = 1 / dpx, step = T / SECTIONS;
  g.fillStyle = LANE_COLOUR;
  g.fillRect(0, 0, T, T);
  const lane = Math.max(0.35, px * 0.9);
  const furrows = dpx >= 1.6;
  const breaks = [];
  for (let a = 0; a < SECTIONS; a++) {
    for (let b = 0; b < SECTIONS; b++) {
      const t = r(), n = sectionSplit(t), vert = r() < 0.5;
      for (let k = 0; k < n; k++) {
        const q = sectionRect(n, k, vert);
        const x = (a + q[0] * q[2]) * step, y = (b + q[1] * q[3]) * step;
        const fw = step * q[2], fh = step * q[3];
        paintField(g, r, x + lane / 2, y + lane / 2, fw - lane, fh - lane, px, furrows);
      }
      if (r() < 0.06) {
        breaks.push([a * step, b * step, step, r() < 0.5]);
      }
    }
  }
  if (dpx >= 1.2) {
    windbreaks(g, breaks, 0.3, px);
  }
}

/** Soft continuous tree lines along a few lanes (never across the tile edge). */
function windbreaks(g, breaks, cr, px) {
  const T = FIELD_T;
  for (const [x0, y0, len, horiz] of breaks) {
    const pts = [];
    for (let t = 0; t <= len; t += 0.5) {
      const p = horiz ? [x0 + t, y0] : [x0, y0 + t];
      if (p[0] > 1 && p[0] < T - 1 && p[1] > 1 && p[1] < T - 1) {
        pts.push(p);
      }
    }
    if (pts.length > 3) {
      treeLine(g, pts, cr, px, rng(Math.floor(x0 * 31 + y0 * 17)));
    }
  }
}

function paintField(g, r, x, y, fw, fh, px, furrows) {
  const c = CROPS[pickWeighted(r, CROP_W)][0];
  g.fillStyle = css(c);
  g.fillRect(x, y, fw, fh);
  // A soft within-field variation (wetter / drier ground), lit from the upper left.
  const gr = g.createLinearGradient(x, y, x + fw, y + fh);
  gr.addColorStop(0, "rgba(255,248,215,.16)");
  gr.addColorStop(0.6, "rgba(255,248,215,0)");
  gr.addColorStop(1, "rgba(40,30,0,.12)");
  g.fillStyle = gr;
  g.fillRect(x, y, fw, fh);
  if (furrows) {
    paintFurrows(g, r, x, y, fw, fh, c, px);
  }
  g.lineWidth = Math.max(px, 0.15);
  g.strokeStyle = "rgba(255,246,210,.3)";
  g.beginPath();
  g.moveTo(x, y + fh); g.lineTo(x, y); g.lineTo(x + fw, y);
  g.stroke();
  g.strokeStyle = "rgba(70,50,20,.3)";
  g.beginPath();
  g.moveTo(x + fw, y); g.lineTo(x + fw, y + fh); g.lineTo(x, y + fh);
  g.stroke();
}

function paintFurrows(g, r, x, y, fw, fh, c, px) {
  const step = Math.max(0.7, px * 3.2);
  const alongX = fw > fh ? r() < 0.8 : r() < 0.2;
  g.strokeStyle = css(shade(c, -0.28), 0.38);
  g.lineWidth = Math.max(px * 0.9, step * 0.28);
  g.beginPath();
  if (alongX) {
    for (let yy = y + step / 2; yy < y + fh; yy += step) {
      g.moveTo(x + 0.2, yy);
      g.lineTo(x + fw - 0.2, yy);
    }
  } else {
    for (let xx = x + step / 2; xx < x + fw; xx += step) {
      g.moveTo(xx, y + 0.2);
      g.lineTo(xx, y + fh - 0.2);
    }
  }
  g.stroke();
}

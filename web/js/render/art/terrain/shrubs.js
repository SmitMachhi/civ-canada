// Northern shrubs: willow and alder clumps of the shrubland, and the low dwarf birch, willow and
// heath mats of the tundra.
import { rng } from "../sprites.js";
import { TAU, softShadow } from "./paint.js";

/** A shrub clump: a few overlapping rounded crowns, greener and darker than sagebrush. */
export function paintShrub(g, upx, v) {
  const r = rng(v * 263 + 17);
  const n = 4 + Math.floor(r() * 3);
  const blobs = [];
  for (let k = 0; k < n; k++) {
    blobs.push([(r() - 0.5) * 0.2, -r() * 0.05, 0.035 + r() * 0.03]);
  }
  crowns(g, upx, blobs, 1, ["#b7c77c", "#62803c", "#2f4a24"], "rgba(20,34,14,.75)");
}

/** A dwarf-shrub mat: wide, knee-high, olive with autumn ochre and rust. */
export function paintDwarfShrub(g, upx, v) {
  const r = rng(v * 257 + 5);
  const n = 4 + Math.floor(r() * 3);
  const blobs = [];
  for (let k = 0; k < n; k++) {
    blobs.push([(r() - 0.5) * 0.26, -r() * 0.02, 0.022 + r() * 0.016]);
  }
  const tints = [
    ["#b4b878", "#6f7a3e", "#3e4824"], ["#d0a86a", "#8f6a34", "#4c3a1e"],
    ["#a8b070", "#56693a", "#2e3c20"], ["#d49270", "#97563a", "#4e2c1c"],
  ];
  crowns(g, upx, blobs, 0.62, tints[v % tints.length], "rgba(34,30,16,.7)");
}

/** Shadows, then outlined crowns lit from the upper left; `flat` squashes them vertically. */
function crowns(g, upx, blobs, flat, [hi, mid, lo], line) {
  const px = 1 / upx;
  blobs.sort((p, q) => p[1] - q[1]);
  for (const [bx, by, br] of blobs) {
    softShadow(g, bx + br * 0.8, by + 0.005, br * 1.4, br * 0.45, 0.28);
  }
  for (const [bx, by, br] of blobs) {
    const cy = by - br * 0.8 * flat;
    g.beginPath();
    g.ellipse(bx, cy, br + px * 1.1, br * flat + px * 1.1, 0, 0, TAU);
    g.fillStyle = line;
    g.fill();
    const gr = g.createRadialGradient(bx - br * 0.4, cy - br * 0.45 * flat, br * 0.05, bx, cy, br);
    gr.addColorStop(0, hi);
    gr.addColorStop(0.5, mid);
    gr.addColorStop(1, lo);
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(bx, cy, br, br * flat, 0, 0, TAU);
    g.fill();
  }
}

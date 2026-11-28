// Wonder tiles: kinds, motifs and the wonder stamp on its plinth.
import { paintHistoric, paintUniversity } from "./campus.js";
import { paintCoast } from "./coast.js";
import { LANDMARK_ART } from "./landmarks.js";
import { TAU, groundShadow, ink, stamp, star } from "./paint.js";
import { paintForest, paintPeak } from "./parks.js";

export const WONDER_KINDS = {
  natural: { name: "Natural wonder", ring: "#8fd07a", base: "#3f6a34", icon: "w-park" },
  university: { name: "Great university", ring: "#8fb8ec", base: "#2c4a78", icon: "w-university" },
  landmark: { name: "Landmark", ring: "#ecc46a", base: "#6a4a1c", icon: "w-landmark" },
  // the owner's editorial landmarks (landmarks.json): a red plinth with a white rim
  iconic: { name: "Iconic landmark", ring: "#f4efe4", base: "#8e2a22", icon: "w-landmark" },
};

/**
 * Wonder motifs: what stands on the plinth, chosen from the wonder's own data
 * (ext/layers/model.js wonderMotif): a park by its hex's relief and water, a marine area as coast,
 * a historic site as a stone tower, a university as one of three halls.
 */
export const WONDER_MOTIFS = {
  natural: ["peak", "forest", "coast"],
  university: ["hall", "redhall", "spire"],
  landmark: ["historic", "coast"],
};

export const MOTIF_LABELS = {
  peak: "Snow peak", forest: "Forest", coast: "Coast & lighthouse", hall: "Domed hall",
  redhall: "Domed hall (red)", spire: "Bell tower", historic: "Historic site",
};

/**
 * A wonder tile: a raised round plinth with a gold rim (the wonder "seal"), and the wonder itself
 * on top, drawn from its `motif` (see WONDER_MOTIFS).
 */
export function drawWonder(ctx, kind, x, y, size, { rank = null, motif } = {}) {
  console.assert(MOTIF_PAINT[motif], `unknown wonder motif ${motif}`);
  const top = rank != null && rank <= 3 ? 1 : 0;
  stamp(ctx, `site:wonder:${kind}:${motif}:${top}`, x, y, size,
      { x0: -1.2, y0: -1.45, x1: 1.2, y1: 1.1 }, (g, upx) => paintWonder(g, upx, kind, motif, top));
}

function plinth(g, upx, pal, top) {
  groundShadow(g, 0.66, 1.05, 0.3, 0.35);
  // drum
  g.fillStyle = "#5a4a32";
  g.beginPath();
  g.ellipse(0, 0.5, 0.98, 0.34, 0, 0, Math.PI);
  g.lineTo(-0.98, 0.36);
  g.ellipse(0, 0.36, 0.98, 0.34, 0, Math.PI, 0, true);
  g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.beginPath();
  g.ellipse(0, 0.36, 0.98, 0.34, 0, 0, TAU);
  g.fillStyle = pal.base;
  g.fill();
  g.lineWidth = Math.max(1.6 / upx, top ? 0.09 : 0.06);
  g.strokeStyle = top ? "#f2d27a" : "#c9a45c";
  g.stroke();
  ink(g, upx, 0.7, "rgba(40,26,6,.8)");
}

function paintWonder(g, upx, kind, motif, top) {
  const pal = WONDER_KINDS[kind] || WONDER_KINDS.landmark;
  plinth(g, upx, pal, top);
  MOTIF_PAINT[motif](g, upx);
  if (top) {
    // a small gold star for the top three of a rule
    g.beginPath();
    star(g, 0.82, -1.18, 0.2, 5, 0.45);
    g.fillStyle = "#f2d27a";
    g.fill();
    ink(g, upx, 0.8, "rgba(60,40,6,.9)");
  }
}

// The data-chosen motifs, then the landmark art by its art id (sites/landmarks.js).
const MOTIF_PAINT = {
  peak: paintPeak, forest: paintForest, coast: paintCoast, historic: paintHistoric,
  hall: (g, upx) => paintUniversity(g, upx, 0),
  redhall: (g, upx) => paintUniversity(g, upx, 1),
  spire: (g, upx) => paintUniversity(g, upx, 2),
  ...LANDMARK_ART,
};

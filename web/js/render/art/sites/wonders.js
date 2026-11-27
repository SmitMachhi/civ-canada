// Wonder tiles: kinds, motifs and the wonder stamp on its plinth.
import { paintBallpark, paintBrickHall, paintQuarter } from "./buildings.js";
import { paintLandmark, paintUniversity } from "./campus.js";
import { paintAdobe, paintCarved, paintMission, paintMound, paintStatue } from "./monuments.js";
import { TAU, groundShadow, ink, stamp, star } from "./paint.js";
import { paintCanyon, paintForest, paintPeak } from "./parks.js";
import { paintCoast, paintDesert, paintGeyser } from "./parksDry.js";
import { paintBridge, paintDam, paintSteelArch } from "./structures.js";
import { paintFlight, paintGantry, paintSpike } from "./transport.js";

export const WONDER_KINDS = {
  natural: { name: "Natural wonder", ring: "#8fd07a", base: "#3f6a34", icon: "w-park" },
  university: { name: "Great university", ring: "#8fb8ec", base: "#2c4a78", icon: "w-university" },
  landmark: { name: "Landmark", ring: "#ecc46a", base: "#6a4a1c", icon: "w-landmark" },
};

/**
 * Wonder motifs: what stands on the plinth. Each wonder gets the motif that says what the site is
 * (ext/layers/model.js maps wonder ids to motifs); `variant` only picks a fallback for an id it
 * does not know.
 */
export const WONDER_MOTIFS = {
  natural: ["peak", "canyon", "forest", "desert", "geyser", "coast", "bridge", "dam", "arch",
      "obelisk"],
  university: ["hall", "redhall", "spire"],
  landmark: ["statue", "mission", "gantry", "mound", "adobe", "ballpark", "brickhall", "rotunda",
      "carved", "quarter", "flight", "spike", "dam", "obelisk", "arch", "memorial"],
};

export const MOTIF_LABELS = {
  peak: "Snow peak", canyon: "Canyon", forest: "Forest", desert: "Desert",
      geyser: "Hot springs & geysers", coast: "Coast & lighthouse",
  bridge: "Bridge", dam: "Dam", arch: "Steel arch", obelisk: "Obelisk", hall: "Domed hall",
      redhall: "Domed hall (red)",
  spire: "Bell tower", statue: "Statue", mission: "Mission", gantry: "Launch tower",
      mound: "Earth mound", adobe: "Pueblo",
  ballpark: "Ballpark", brickhall: "Brick hall", rotunda: "Rotunda", carved: "Carved mountain",
      quarter: "Old quarter",
  flight: "First flight", spike: "Golden spike", memorial: "Memorial arch",
};

const FALLBACK = { natural: ["peak", "forest", "canyon"], university: ["hall", "redhall", "spire"],
    landmark: ["obelisk", "memorial", "rotunda"] };

/**
 * A wonder tile: a raised round plinth with a gold rim (the wonder "seal"), and the wonder itself
 * on top, drawn from its `motif` (see WONDER_MOTIFS). Without a motif, `variant` picks one of three
 * generic ones for the kind.
 */
export function drawWonder(ctx, kind, x, y, size, { variant = 0, rank = null, motif = null } = {}) {
  const fb = FALLBACK[kind] || FALLBACK.landmark;
  const mo = motif && MOTIF_LABELS[motif] ? motif : fb[((variant % 3) + 3) % 3];
  const top = rank != null && rank <= 3 ? 1 : 0;
  stamp(ctx, `site:wonder:${kind}:${mo}:${top}`, x, y, size,
      { x0: -1.2, y0: -1.45, x1: 1.2, y1: 1.1 }, (g, upx) => paintWonder(g, upx, kind, mo, top));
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
  (MOTIF_PAINT[motif] || MOTIF_PAINT.obelisk)(g, upx);
  if (top) {
    // a small gold star for the top three of a rule
    g.beginPath();
    star(g, 0.82, -1.18, 0.2, 5, 0.45);
    g.fillStyle = "#f2d27a";
    g.fill();
    ink(g, upx, 0.8, "rgba(60,40,6,.9)");
  }
}

const MOTIF_PAINT = {
  peak: paintPeak,
  canyon: paintCanyon, forest: paintForest, desert: paintDesert, geyser: paintGeyser,
      coast: paintCoast, bridge: paintBridge,
  dam: paintDam, arch: paintSteelArch,
  obelisk: (g, upx) => paintLandmark(g, upx, 0),
  memorial: (g, upx) => paintLandmark(g, upx, 1),
  rotunda: (g, upx) => paintLandmark(g, upx, 2),
  hall: (g, upx) => paintUniversity(g, upx, 0),
  redhall: (g, upx) => paintUniversity(g, upx, 1),
  spire: (g, upx) => paintUniversity(g, upx, 2),
  statue: paintStatue, mission: paintMission, gantry: paintGantry, mound: paintMound,
      adobe: paintAdobe,
  ballpark: paintBallpark, brickhall: paintBrickHall, carved: paintCarved, quarter: paintQuarter,
      flight: paintFlight,
  spike: paintSpike,
};

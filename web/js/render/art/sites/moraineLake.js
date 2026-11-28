// Moraine Lake (Banff, Alberta): a small turquoise lake under the wall of the Ten Peaks, a row
// of sharp grey summits with snow on their ledges, dark conifers on the near shore and the
// rockpile of pale boulders at the outlet, logs afloat beside it.
import { massif, plinthIso, plinthTop, smoothPath } from "./landmarkParts.js";
import { fillInk, ink, poly } from "./paint.js";
import { pine } from "./parks.js";

const ROCK = "#8b9099", DARK = "#5c626e", SNOW = "#f4f6fa", SCREE = "#b9b3a2";
const LAKE = "#25b4b8", FOREST = "#3a6540", BOULDER = "#dcd6c4";
const FOOT = 0.3;
const CREST = [[-0.97, FOOT], [-0.92, -0.1], [-0.78, -0.52], [-0.68, -0.3], [-0.52, -0.8],
  [-0.44, -0.62], [-0.36, -0.4], [-0.26, -0.56], [-0.14, -0.98], [-0.02, -0.58], [0.06, -0.7],
  [0.2, -1.12], [0.3, -0.86], [0.38, -0.56], [0.5, -0.9], [0.6, -0.5], [0.72, -0.66],
  [0.84, -0.24], [0.97, FOOT]];
// snow on the wall's ledges [left, right, y], caps on the lit side of the high summits
// [x, y, size] and scree fans at its foot [x, top, half width]
const LEDGES = [[-0.62, -0.42, -0.5], [-0.24, -0.02, -0.66], [0.08, 0.34, -0.78],
  [0.42, 0.58, -0.58], [-0.88, -0.66, -0.14], [-0.5, -0.16, -0.22], [-0.06, 0.3, -0.36],
  [0.4, 0.8, -0.18]];
const CAPS = [[-0.52, -0.8, 0.2], [-0.14, -0.98, 0.26], [0.2, -1.12, 0.3], [0.5, -0.9, 0.2]];
const FANS = [[-0.36, 0, 0.2], [0.02, -0.06, 0.2], [0.6, 0.02, 0.18]];
// the lake on the plinth (ground u, v), the far shore along the wall's foot
const SHORE = [[-0.77, 0.1], [-0.4, -0.4], [0.12, -0.78], [0.48, -0.73], [0.66, -0.41],
  [0.65, -0.07], [0.72, 0.28], [0.49, 0.63], [0.05, 0.78], [-0.45, 0.7], [-0.76, 0.43]];
const PINES = [[-0.8, 0.4, 0.42], [0.82, 0.4, 0.44], [-0.66, 0.5, 0.5], [0.7, 0.46, 0.34],
  [-0.5, 0.56, 0.38]];
const BOULDERS = [[0.42, 0.5, 0.1], [0.56, 0.55, 0.1], [0.3, 0.58, 0.09], [0.46, 0.61, 0.12],
  [0.62, 0.6, 0.08]];
const LOGS = [[-0.06, 0.55, 0.2, 0.5], [0, 0.6, 0.22, 0.58], [-0.2, 0.52, -0.02, 0.5]];

export function paintMoraineLake(g, upx) {
  massif(g, upx, CREST, { fill: ROCK, shadeFill: DARK, lean: 0.2, ridge: 0.08,
    inside: () => snow(g) });
  g.save();
  plinthTop(g);
  g.clip();
  g.fillStyle = SCREE;
  g.fillRect(-1, 0, 2, 0.8);
  // forest floor on the near shore
  g.fillStyle = FOREST;
  g.fillRect(-1, 0.3, 2, 0.5);
  smoothPath(g, SHORE.map(([u, v]) => plinthIso(u, v)));
  fillInk(g, upx, LAKE, 0.8);
  logs(g, upx);
  g.restore();
  for (const [x, y, h] of PINES) {
    pine(g, upx, x, y, h, "#27492d");
  }
  for (const b of BOULDERS) {
    boulder(g, upx, ...b);
  }
}

function snow(g) {
  g.fillStyle = SCREE;
  for (const [x, y, w] of FANS) {
    poly(g, [x, y, x + w, FOOT, x - w, FOOT]);
    g.fill();
  }
  g.fillStyle = SNOW;
  for (const [x0, x1, y] of LEDGES) {
    poly(g, [x0, y, x1, y - 0.03, x1 + 0.02, y + 0.03, x0 + 0.03, y + 0.06]);
    g.fill();
  }
  for (const [x, y, r] of CAPS) {
    poly(g, [x, y, x + r * 0.12, y + r * 0.5, x - r * 0.1, y + r * 0.4, x - r * 0.22, y + r * 0.8,
      x - r * 0.4, y + r * 0.62]);
    g.fill();
  }
}

function logs(g, upx) {
  g.lineCap = "round";
  for (const [w, col] of [[3, "rgba(28,20,10,.9)"], [1.6, "#cdb98f"]]) {
    g.beginPath();
    for (const [x0, y0, x1, y1] of LOGS) {
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
    }
    ink(g, upx, w, col);
  }
}

/** One boulder of the rockpile: pale, its right side in shade. */
function boulder(g, upx, x, y, r) {
  const rock = [x - r, y, x - r * 0.7, y - r * 0.8, x + r * 0.2, y - r, x + r, y - r * 0.4,
    x + r * 0.85, y];
  poly(g, rock);
  g.fillStyle = BOULDER;
  g.fill();
  poly(g, [x + r * 0.2, y - r, x + r, y - r * 0.4, x + r * 0.85, y, x + r * 0.1, y]);
  g.fillStyle = "#a9a390";
  g.fill();
  poly(g, rock);
  ink(g, upx, 0.7);
}

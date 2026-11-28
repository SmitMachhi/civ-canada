// Mount Logan (Kluane, Yukon): a broad massif buried in snow, a long summit plateau of rounded
// tops, dark rock showing only low on its steep shaded faces, a blue icefall and a wide striped
// glacier flowing out at its foot.
import { massif, plinthIso, plinthTop, smoothPath } from "./landmarkParts.js";
import { fillInk, poly } from "./paint.js";

const SNOW = "#f5f8fc", SHADE = "#c3d5ea", ICE = "#9dbde0", ROCK = "#474d5b";
const FOOT = 0.3, RIDGE = 0.12, LEAN = 0.4;
// flaring flanks and the west shoulder, then the plateau: the west top, the main summit and two
// east tops, and the east shoulder
const CREST = [[-0.97, FOOT], [-0.93, 0.03], [-0.84, -0.19], [-0.74, -0.26], [-0.68, -0.2],
  [-0.62, -0.45], [-0.54, -0.74], [-0.44, -0.9], [-0.36, -0.84], [-0.28, -0.93], [-0.18, -0.98],
  [-0.08, -0.96], [0.02, -0.86], [0.12, -0.9], [0.26, -0.94], [0.34, -0.88], [0.42, -0.82],
  [0.5, -0.87], [0.6, -0.84], [0.68, -0.6], [0.76, -0.4], [0.84, -0.36], [0.91, -0.12],
  [0.95, 0.1], [0.97, FOOT]];
// the shaded faces under the west shoulder and three tops [top x, top y, col x, col y, how high
// the rock shows], and the face under the main summit that carries the icefall
const ROCK_FACES = [[-0.74, -0.26, -0.68, -0.2, 0.5], [-0.44, -0.9, -0.36, -0.84, 0.4],
  [0.26, -0.94, 0.42, -0.82, 0.36], [0.6, -0.84, 1.3, FOOT, 0.38]];
const ICE_FACE = [-0.08, -0.96, 0.02, -0.86];
// the glacier's tongue on the plinth (ground u, v) and its two medial moraines
const TONGUE = [[-0.3, -0.12], [0.01, 0.16], [0, 0.58], [-0.29, 0.96], [-0.19, 1.19],
  [0.27, 1.07], [0.56, 0.56], [0.66, 0.01], [0.49, -0.41], [0.23, -0.64]];
const MORAINES = [[[-0.09, -0.24], [0.3, 0.12], [0.16, 0.59], [-0.21, 1.09]],
  [[0.09, -0.43], [0.64, 0.03], [0.36, 0.64], [0.02, 1.18]]];

export function paintMountLogan(g, upx) {
  massif(g, upx, CREST, { fill: SNOW, shadeFill: SHADE, lean: LEAN, ridge: RIDGE, round: true,
    inside: () => {
      icefall(g, upx);
      for (const f of ROCK_FACES) {
        rock(g, upx, ...f);
      }
    } });
  glacier(g, upx);
}

/** Point across a shaded face at height y: t 0 on its ridge, 1 in its gully. */
function across(x0, y0, x1, y1, t, y) {
  const l = x0 + (y - y0) * RIDGE, r = x1 + (y - y1) * LEAN;
  return [l + (r - l) * t, y];
}

/** Bare rock low on a shaded face, its top broken, a snow ledge lying across it. */
function rock(g, upx, x0, y0, x1, y1, f) {
  const top = FOOT - (FOOT - y0) * f, d = FOOT - top;
  const at = (t, k) => across(x0, y0, x1, y1, t * 0.72, top + d * k);
  poly(g, [at(0, -0.3), at(0.3, 0.1), at(0.5, -0.12), at(0.72, 0.2), at(1, 0.12), at(1, 1),
    at(0, 1)].flat());
  fillInk(g, upx, ROCK, 0.6);
  poly(g, [at(0, 0.48), at(0.8, 0.4), at(0.86, 0.54), at(0, 0.64)].flat());
  g.fillStyle = SNOW;
  g.fill();
}

/** The icefall down the face under the main summit: blue shadow, two crevasses across. */
function icefall(g, upx) {
  const at = (t, y) => across(...ICE_FACE, t, y);
  poly(g, [at(0, -0.56), at(1, -0.5), at(1, FOOT), at(0, FOOT)].flat());
  g.fillStyle = ICE;
  g.fill();
  // two crevasses bowed across it
  g.beginPath();
  for (const [y, a, b] of [[-0.2, 0.1, 0.8], [0.1, 0.25, 0.95]]) {
    g.moveTo(...at(a, y));
    g.quadraticCurveTo(...at((a + b) / 2, y - 0.09), ...at(b, y - 0.01));
  }
  g.strokeStyle = "#7ea4cf";
  g.lineWidth = Math.max(1 / upx, 0.03);
  g.stroke();
}

/** The icefield in front of the foot and the glacier's tongue across it, striped by moraines. */
function glacier(g, upx) {
  g.save();
  plinthTop(g);
  g.clip();
  g.fillStyle = "#c9dbee";
  g.fillRect(-1, FOOT, 2, 0.5);
  smoothPath(g, TONGUE.map(([u, v]) => plinthIso(u, v)));
  fillInk(g, upx, SNOW, 0.9);
  g.beginPath();
  for (const m of MORAINES) {
    const [a, b, c, d] = m.map(([u, v]) => plinthIso(u, v));
    g.moveTo(...a);
    g.bezierCurveTo(...b, ...c, ...d);
  }
  g.strokeStyle = "#7c8694";
  g.lineWidth = Math.max(1.1 / upx, 0.022);
  g.stroke();
  g.restore();
}

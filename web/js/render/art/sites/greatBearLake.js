// Great Bear Lake (Northwest Territories): a vast sheet of clear, deep blue cold water with five
// long arms, low bare rock shores, open tundra to the north, a few stunted spruce to the south
// and ice floes on the water. Nothing stands on it: its emptiness is the place.
import { plinthIso, plinthTop, smoothPath } from "./landmarkParts.js";
import { fillInk, ink, poly } from "./paint.js";
import { pine } from "./parks.js";

const WATER = "#1f5fa6", DEEP = "#174a8a", ROCK = "#cbc5b2", TUNDRA = "#a8a273";
const TAIGA = "#7d8f5c";
/** Map point (east, south of the lake's middle) on the plinth: north is up and back. */
const at = (e, s) => plinthIso((e + s) / 2, (s - e) / 2);
// the shore, clockwise from the end of Smith Arm (west): Dease Arm (north-east), McTavish Arm
// (east), McVicar Arm (south), Keith Arm (south-west)
const SHORE = [[-1.15, -0.4], [-0.85, -0.66], [-0.45, -0.68], [-0.15, -0.8], [0.25, -1.04],
  [0.58, -1.02], [0.78, -0.9], [0.66, -0.74], [0.42, -0.5], [0.8, -0.62], [1.05, -0.66],
  [1.18, -0.4], [1.14, 0], [0.95, 0.32], [0.66, 0.3], [0.5, 0.3], [0.42, 0.7], [0.2, 1.06],
  [-0.02, 1.02], [0.04, 0.7], [0, 0.36], [-0.3, 0.4], [-0.42, 0.7], [-0.6, 0.92], [-0.9, 0.8],
  [-0.86, 0.5], [-0.55, 0.3], [-0.3, 0.06], [-0.75, -0.08], [-1.1, -0.1]];
// the deep middle of the lake
const DEEP_WATER = [[-0.2, -0.4], [0.5, -0.42], [0.95, -0.2], [0.5, 0.1], [0, 0]];
// ice floes [east, south, size]
const FLOES = [[0.3, -0.2, 0.13], [0.78, -0.08, 0.1], [-0.12, -0.44, 0.07], [-0.72, -0.36, 0.07],
  [-0.62, 0.6, 0.06]];
// stunted spruce on the south shore [east, south, height]
const SPRUCE = [[-1.05, 0.5, 0.12], [-0.16, 0.74, 0.13], [-0.24, 0.92, 0.1], [0.72, 0.68, 0.13],
  [0.88, 0.56, 0.1], [0.56, 0.92, 0.12], [1.06, 0.44, 0.1]];

export function paintGreatBearLake(g, upx) {
  g.save();
  plinthTop(g);
  g.clip();
  g.fillStyle = TUNDRA;
  g.fillRect(-1, 0, 2, 0.8);
  // the treeline: taiga south of the lake
  poly(g, [at(-1.5, -0.1), at(-0.5, 0.15), at(0.5, 0.45), at(1.5, 0.35), at(1.5, 1.4),
    at(-1.5, 1.4)].flat());
  g.fillStyle = TAIGA;
  g.fill();
  // bare rock along the shore, then the water
  smoothPath(g, SHORE.map(([e, s]) => at(e, s)));
  g.lineJoin = "round";
  g.lineWidth = 0.08;
  g.strokeStyle = ROCK;
  g.stroke();
  fillInk(g, upx, WATER, 0.8);
  smoothPath(g, DEEP_WATER.map(([e, s]) => at(e, s)));
  g.fillStyle = DEEP;
  g.fill();
  for (const [e, s, r] of FLOES) {
    floe(g, upx, ...at(e, s), r);
  }
  g.restore();
  for (const [e, s, h] of SPRUCE) {
    pine(g, upx, ...at(e, s), h, "#33583a");
  }
}

/** A flat pan of ice: white, a thin blue edge on the side away from the light. */
function floe(g, upx, x, y, r) {
  const pan = (dy) => [x - r, y + dy, x - r * 0.3, y - r * 0.36 + dy, x + r * 0.7,
    y - r * 0.26 + dy, x + r, y + r * 0.1 + dy, x + r * 0.2, y + r * 0.34 + dy];
  poly(g, pan(r * 0.14));
  g.fillStyle = "#9cc3e6";
  g.fill();
  poly(g, pan(0));
  g.fillStyle = "#f6f9fc";
  g.fill();
  ink(g, upx, 0.6, "#7fa8d4");
}

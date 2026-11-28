// Confederation Bridge: a long, low, gently curving concrete bridge of identical arched spans
// striding over the Northumberland Strait to the red cliffs of Prince Edward Island, with one
// taller navigation span. Three shapes: the water, the row of piers, the red shore.
import { plinthIso } from "./landmarkParts.js";
import { TAU, fillInk, ink, poly } from "./paint.js";

const RX = 0.96, RY = 0.33, CY = 0.36; // the plinth top inside its rim
const SEA = "#4a8fc0", CONCRETE = "#ece7da", SHIELD = "#cfc9b8", DECK = "#f8f5ec";
const CLIFF = "#b9533a", GRASS = "#78a44e";
const SHORE_U = -0.5, CLIFF_H = 0.14, PIERS = 8, HAUNCH = 0.08, CROWN = 0.04;

// The bridge's centre line on the water (t 0 at the near rim, 1 on the island), how much smaller
// it is drawn with distance, and the deck's height: falling toward the island, with the hump of
// the navigation span a third of the way over.
const lineAt = (t) => plinthIso(0.92 - 1.44 * t, -0.25 + 0.32 * t + 0.45 * t * (1 - t));
const scaleAt = (t) => 1 - 0.4 * t;
const deckAt = (t) => 0.3 - 0.14 * t + 0.06 * Math.exp(-(((t - 0.3) / 0.13) ** 2));

function deckTop(t) {
  const [x, y] = lineAt(t);
  return [x, y - deckAt(t)];
}

// Pier positions: evenly spaced on the real bridge, so closer together with distance here.
const PIER_T = Array.from({ length: PIERS }, (_, k) =>
    0.04 + 0.9 * (1 - 0.88 ** k) / (1 - 0.88 ** (PIERS - 1)));

// The piers are a pixel or two wide at map size: their ink thins there so they stay pale.
const pen = (upx, w) => Math.min(w, upx * 0.02);

export function paintConfederationBridge(g, upx) {
  sea(g, upx);
  island(g, upx);
  for (const t of PIER_T.slice().reverse()) {
    pier(g, upx, t);
  }
  roadway(g, upx);
  girder(g, upx);
}

function sea(g, upx) {
  g.beginPath();
  g.ellipse(0, CY, RX, RY, 0, 0, TAU);
  g.fillStyle = SEA;
  g.fill();
  // the bridge's shadow on the water, cast to the lower right
  g.beginPath();
  for (let k = 0; k <= 16; k++) {
    g.lineTo(...lineAt(k / 16));
  }
  for (let k = 16; k >= 0; k--) {
    const [x, y] = lineAt(k / 16), h = deckAt(k / 16);
    g.lineTo(x + h * 0.5, y + h * 0.2);
  }
  g.fillStyle = "rgba(20,50,90,.22)";
  g.fill();
  g.beginPath();
  for (const [x, y] of [[-0.5, 0.5], [-0.12, 0.6], [0.3, 0.6], [0.6, 0.27], [0.28, 0.16]]) {
    g.moveTo(x - 0.1, y);
    g.quadraticCurveTo(x - 0.05, y - 0.04, x, y);
    g.quadraticCurveTo(x + 0.05, y + 0.04, x + 0.1, y);
  }
  ink(g, upx, 0.9, "rgba(230,245,255,.7)");
}

/** Where the island's straight shoreline (ground u = SHORE_U) meets the rim: [front, back]. */
function shoreEnds() {
  const a = (0.69 / RX) ** 2, b = (0.24 / RY) ** 2;
  const qa = a + b, qb = 2 * SHORE_U * (b - a), qc = qa * SHORE_U ** 2 - 1;
  const root = Math.sqrt(qb * qb - 4 * qa * qc);
  return [(-qb + root) / (2 * qa), (-qb - root) / (2 * qa)].map((v) => plinthIso(SHORE_U, v));
}

/** Prince Edward Island across the back left: a red sandstone cliff with green on top. */
function island(g, upx) {
  const [F, K] = shoreEnds();
  const up = ([x, y]) => [x, y - CLIFF_H];
  poly(g, [-RX, CY, ...F, ...K, ...up(K), ...up(F), -RX, CY - CLIFF_H]);
  fillInk(g, upx, CLIFF, 1);
  // gullies worn into the soft sandstone
  g.beginPath();
  for (let k = 1; k < 9; k++) {
    const x = F[0] + (K[0] - F[0]) * k / 9, y = F[1] + (K[1] - F[1]) * k / 9;
    g.moveTo(x, y - CLIFF_H * 0.9);
    g.lineTo(x + 0.012, y - CLIFF_H * (k % 2 ? 0.25 : 0.45));
  }
  ink(g, upx, 0.9, "rgba(110,38,24,.6)");
  const angle = ([x, y]) => Math.atan2((y - CY) / RY, x / RX);
  g.beginPath();
  g.moveTo(...up(F));
  g.lineTo(...up(K));
  g.ellipse(0, CY - CLIFF_H, RX, RY, 0, angle(K), angle(F) - TAU, true);
  g.closePath();
  fillInk(g, upx, GRASS, 1);
  fields(g, upx);
  // surf along the foot of the cliff
  g.beginPath();
  g.moveTo(F[0], F[1] + 0.015);
  g.lineTo(K[0], K[1] + 0.015);
  ink(g, upx, 1.2, "rgba(244,240,228,.85)");
}

/** The island's patchwork: two fields and the road running inland from the bridge. */
function fields(g, upx) {
  const top = (u, v) => {
    const [x, y] = plinthIso(u, v);
    return [x, y - CLIFF_H];
  };
  for (const [u, v, a, b, col] of [[-0.68, 0.42, 0.1, 0.16, "#d9c26a"],
    [-0.7, -0.32, 0.11, 0.17, "#5f8f43"]]) {
    poly(g, [...top(u - a, v - b), ...top(u + a, v - b), ...top(u + a, v + b),
      ...top(u - a, v + b)]);
    g.fillStyle = col;
    g.fill();
  }
  g.beginPath();
  g.moveTo(...top(SHORE_U, 0.07));
  g.lineTo(...top(-0.86, 0.07));
  ink(g, upx, 1.6, "#efe6cc");
}

/** One pier: a tapering shaft on a cone-shaped ice shield at the waterline. */
function pier(g, upx, t) {
  const [x, y] = lineAt(t), s = scaleAt(t), w = 0.032 * s;
  const h = deckAt(t) - HAUNCH * s * 0.5;
  poly(g, [x - w * 1.25, y, x - w, y - h, x + w, y - h, x + w * 1.25, y]);
  fillInk(g, upx, CONCRETE, pen(upx, 0.8));
  poly(g, [x + w * 0.3, y, x + w * 0.3, y - h, x + w, y - h, x + w * 1.25, y]);
  g.fillStyle = "rgba(60,50,40,.16)";
  g.fill();
  poly(g, [x - w * 2.3, y + 0.012 * s, x - w * 1.15, y - 0.06 * s, x + w * 1.15, y - 0.06 * s,
    x + w * 2.3, y + 0.012 * s]);
  fillInk(g, upx, SHIELD, pen(upx, 0.8));
}

/** The top of the deck: a pale strip behind the girder's upper edge. */
function roadway(g, upx) {
  g.beginPath();
  for (let k = 0; k <= 16; k++) {
    g.lineTo(...deckTop(k / 16));
  }
  for (let k = 16; k >= 0; k--) {
    const [x, y] = deckTop(k / 16), w = 0.06 * scaleAt(k / 16);
    g.lineTo(x + w * 0.69, y - w * 0.24);
  }
  g.closePath();
  fillInk(g, upx, DECK, pen(upx, 0.8));
}

/** The near face of the box girder: flat on top, arched from pier to pier underneath. */
function girder(g, upx) {
  const under = (t, d) => {
    const [x, y] = deckTop(t);
    return [x, y + d * scaleAt(t)];
  };
  g.beginPath();
  for (let k = 0; k <= 16; k++) {
    g.lineTo(...deckTop(k / 16));
  }
  const stops = [1, ...PIER_T.slice().reverse(), 0];
  g.lineTo(...under(1, HAUNCH));
  for (let k = 1; k < stops.length; k++) {
    const A = under(stops[k - 1], HAUNCH), B = under(stops[k], HAUNCH);
    const M = under((stops[k - 1] + stops[k]) / 2, CROWN);
    g.quadraticCurveTo(2 * M[0] - (A[0] + B[0]) / 2, 2 * M[1] - (A[1] + B[1]) / 2, B[0], B[1]);
  }
  g.closePath();
  fillInk(g, upx, CONCRETE, pen(upx, 0.9));
}

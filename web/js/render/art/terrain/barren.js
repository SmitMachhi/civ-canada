// Barren ground of the Arctic and the high mountains: frost-shattered rock, block fields of
// angular stones, sorted stone circles of patterned ground and lichen crusts. One ground stamp per
// zoom tier and one texture tile.
import { rng, wrapDraw } from "../sprites.js";
import { byLod } from "../lod.js";
import { TAU, blobPath, blotches, hexClip, poly, speckle } from "./paint.js";

// Stone faces lit from the upper left: [lit, shade, outline].
const STONE = [
  ["#b8b6ae", "#7d7b75", "rgba(34,36,38,.7)"], ["#a7a399", "#6f6b64", "rgba(34,32,30,.7)"],
  ["#c4c0b4", "#8a867c", "rgba(40,38,34,.7)"],
];

// Crustose lichen: map-lichen green, orange, black.
const LICHEN = ["rgba(178,190,96,.85)", "rgba(214,128,46,.8)", "rgba(30,30,28,.7)"];

/**
 * Barren underlay for a flat barren hex. lod: "mid" (gravel mottling and block-field stones),
 * "near" (+ sorted stone circles) or "close" (+ more and smaller stones, frost cracks, lichen).
 * Hex-clipped and feathered toward the edge.
 */
export function paintFellfield(g, upx, v, lod) {
  const r = rng(v * 787 + 37);
  const px = 1 / upx;
  hexClip(g, 0.96);
  const patches = [
    "rgba(226,224,214,.3)", "rgba(92,94,92,.24)", "rgba(150,112,72,.14)", "rgba(176,178,170,.26)",
  ];
  for (let k = 0; k < 10; k++) {
    blobPath(g, (r() - 0.5) * 1.5, (r() - 0.5) * 1.6, 0.12 + r() * 0.18, 0.07 + r() * 0.08, r);
    g.fillStyle = patches[k % patches.length];
    g.fill();
  }
  if (lod !== "mid") {
    stoneCircles(g, rng(v * 791 + 5), px, lod === "close" ? 9 : 6);
  }
  if (lod === "close") {
    frostCracks(g, r, px);
  }
  const n = byLod(lod, 14, 22, 34);
  stones(g, r, px, n, lod === "close" ? 0.7 : 1, lod === "close");
  g.globalCompositeOperation = "destination-in";
  const fe = g.createRadialGradient(0, 0, 0.55, 0, 0, 0.98);
  fe.addColorStop(0, "rgba(0,0,0,1)");
  fe.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = fe;
  g.fillRect(-1, -1.1, 2, 2.2);
  g.globalCompositeOperation = "source-over";
}

/** Angular frost-shattered stones in loose clusters (a block field), nearer ones drawn last. */
function stones(g, r, px, n, f, lichen) {
  const list = [];
  for (let c = 0; c < 4; c++) {
    const cx = (r() - 0.5) * 1.2, cy = (r() - 0.5) * 1.3;
    for (let k = 0; k < n / 4; k++) {
      const s = (0.022 + r() * 0.03) * f;
      list.push([cx + (r() - 0.5) * 0.5, cy + (r() - 0.5) * 0.36, s, Math.floor(r() * 3)]);
    }
  }
  list.sort((p, q) => p[1] - q[1]);
  for (const [x, y, s, t] of list) {
    stone(g, x, y, s, STONE[t], r, px, lichen);
  }
}

/** One angular stone: a dark outline, a lit top-left face and a shaded right face. */
function stone(g, x, y, s, [lit, shd, line], r, px, lichen) {
  const pts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + r() * 0.6, d = s * (0.75 + r() * 0.4);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62]);
  }
  g.fillStyle = "rgba(20,22,24,.28)";
  g.beginPath();
  g.ellipse(x + s * 0.35, y + s * 0.4, s * 1.05, s * 0.45, 0, 0, TAU);
  g.fill();
  poly(g, pts);
  g.fillStyle = shd;
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = Math.max(px, 0.006);
  g.stroke();
  poly(g, [pts[2], pts[3], [x, y], pts[1]].map(([px2, py2]) => [px2 - s * 0.08, py2 - s * 0.1]));
  g.fillStyle = lit;
  g.fill();
  if (lichen && r() < 0.6) {
    g.fillStyle = LICHEN[Math.floor(r() * LICHEN.length)];
    g.beginPath();
    g.arc(x - s * 0.2, y - s * 0.15, Math.max(px * 1.2, s * 0.28), 0, TAU);
    g.fill();
  }
}

/** Sorted stone circles: fine pale soil in the middle, a rim of small stones around it. */
function stoneCircles(g, r, px, n) {
  for (let k = 0; k < n; k++) {
    const x = (r() - 0.5) * 1.3, y = (r() - 0.5) * 1.4, rx = 0.08 + r() * 0.05, ry = rx * 0.6;
    g.fillStyle = "rgba(208,202,186,.55)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
    for (let j = 0, m = 14; j < m; j++) {
      const a = (j / m) * TAU + r() * 0.2, d = 1 + (r() - 0.5) * 0.25;
      const sx = x + Math.cos(a) * rx * d, sy = y + Math.sin(a) * ry * d;
      const s = Math.max(px * 1.2, 0.009 + r() * 0.007);
      g.fillStyle = j % 3 ? "rgba(98,98,94,.85)" : "rgba(196,194,186,.9)";
      g.fillRect(sx - s / 2, sy - s / 2, s, s * 0.8);
    }
  }
}

/** Frost cracks: thin dark polygonal lines across the gravel. */
function frostCracks(g, r, px) {
  g.strokeStyle = "rgba(48,50,52,.35)";
  g.lineWidth = Math.max(px, 0.006);
  for (let k = 0; k < 6; k++) {
    let x = (r() - 0.5) * 1.4, y = (r() - 0.5) * 1.5, a = r() * TAU;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      a += (r() < 0.5 ? 1 : -1) * (0.9 + r() * 0.4);
      g.lineTo((x += Math.cos(a) * 0.12), (y += Math.sin(a) * 0.08));
    }
    g.stroke();
  }
}

/** Texture tile (css px): grey gravel mottling, stone speckle, small angular blocks, lichen. */
export function paintFellfieldTexture(g, S) {
  const r = rng(83);
  blotches(g, S, r, 28, 8, 24, "rgba(236,236,228,.07)", "rgba(40,44,48,.08)");
  speckle(g, S, r, 340, "rgba(38,40,42,.2)", "rgba(250,250,244,.16)");
  for (let k = 0; k < 90; k++) {
    const x = r() * S, y = r() * S, s = 1 + r() * 1.6;
    wrapDraw(S, (dx, dy) => {
      g.fillStyle = "rgba(30,32,34,.2)";
      g.fillRect(x + dx + 0.6, y + dy + 0.6, s, s * 0.7);
      g.fillStyle = "rgba(240,238,230,.16)";
      g.fillRect(x + dx, y + dy, s, s * 0.7);
    });
  }
  for (let k = 0; k < 40; k++) {
    const x = r() * S, y = r() * S;
    g.fillStyle = k % 2 ? "rgba(200,124,50,.16)" : "rgba(160,176,90,.16)";
    g.fillRect(x, y, 1.4, 1.1);
  }
}

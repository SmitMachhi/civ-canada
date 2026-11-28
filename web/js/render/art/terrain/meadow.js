// Meadow underlay for grassland up close: grass strokes, wildflower patches and stones.
import { rng } from "../sprites.js";
import { TAU, blobPath, hexClip, softShadow } from "./paint.js";

// Wildflower patches, drawn only on the closest zoom ("c").
function flowerPatches(g, px, r) {
  const flowers = ["#f4dc5c", "#fbf6ea", "#c79ade", "#f0a04a", "#e86a5a"];
  for (let p = 0; p < 3; p++) {
    const cx = (r() - 0.5) * 1.1, cy = (r() - 0.5) * 1.2;
    const col = flowers[Math.floor(r() * flowers.length)];
    for (let k = 0; k < 9; k++) {
      const fx = cx + (r() - 0.5) * 0.2, fy = cy + (r() - 0.5) * 0.12;
      g.fillStyle = col;
      g.beginPath();
      g.arc(fx, fy, Math.max(px * 1.2, 0.01), 0, TAU);
      g.fill();
    }
  }
}

/**
 * Meadow underlay for grassland up close: dense grass strokes in mixed greens and straw,
 * wildflower patches ("c" = close zoom only) and a few stones. Hex-clipped; strokes are short so
 * the clip edge never shows.
 */
export function paintMeadow(g, upx, v, kind) {
  const r = rng(v * 811 + 23);
  const px = 1 / upx;
  hexClip(g, 0.97);
  for (let k = 0; k < 6; k++) {
    blobPath(g, (r() - 0.5) * 1.4, (r() - 0.5) * 1.5, 0.18 + r() * 0.16, 0.1 + r() * 0.08, r);
    g.fillStyle = k % 2 ? "rgba(214,206,120,.16)" : "rgba(60,90,30,.14)";
    g.fill();
  }
  const cols = [
    "rgba(60,92,30,.5)", "rgba(110,146,52,.5)", "rgba(176,196,96,.55)", "rgba(206,196,128,.5)",
  ];
  g.lineWidth = Math.max(px * 1.1, 0.008);
  const n = Math.round(Math.min(420, upx * 2.2));
  for (let k = 0; k < n; k++) {
    const x = (r() - 0.5) * 1.8, y = (r() - 0.5) * 2;
    const len = 0.025 + r() * 0.035, lean = (r() - 0.6) * 0.5;
    g.strokeStyle = cols[k % cols.length];
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(lean) * len, y - Math.cos(lean) * len);
    g.stroke();
  }
  if (kind === "c") {
    flowerPatches(g, px, r);
  }
  for (let k = 0, m = 1 + Math.floor(r() * 3); k < m; k++) {
    const x = (r() - 0.5) * 1.1, y = (r() - 0.5) * 1.2, br = 0.02 + r() * 0.015;
    softShadow(g, x + br * 0.6, y + br * 0.2, br * 1.5, br * 0.5, 0.3);
    g.fillStyle = "#8d877a";
    g.beginPath();
    g.ellipse(x, y - br * 0.3, br, br * 0.7, 0, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(235,230,215,.7)";
    g.beginPath();
    g.ellipse(x - br * 0.3, y - br * 0.55, br * 0.45, br * 0.3, 0, 0, TAU);
    g.fill();
  }
}

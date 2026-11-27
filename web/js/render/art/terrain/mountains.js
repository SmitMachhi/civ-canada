// Mountain massifs: a main peak with shoulders and spurs, in green, rock or snow.
import { rng } from "../sprites.js";
import { softShadow } from "./paint.js";
import { drawPeak } from "./peak.js";
import { CONIF, conifTree } from "./trees.js";

// Rock palettes: bare rock, rock under snow, alpine peaks, and forested ranges.
const MTN = {
  rock: {
    lit: "#b9a990", lit2: "#8d7d68", sh: "#5f5246", sh2: "#43392f",
    line: "#2a2119", snow: 0, h: 0.95,
  },
  rocksnow: {
    lit: "#aea89f", lit2: "#837c72", sh: "#5b5752", sh2: "#3d3a37",
    line: "#24211e", snow: 0.42, h: 1.02,
  },
  peak: {
    lit: "#b3aea7", lit2: "#8a847c", sh: "#5c5956", sh2: "#3e3c3a",
    line: "#211f1d", snow: 0.6, h: 1.24,
  },
  green: {
    lit: "#a59b85", lit2: "#6c7a4a", sh: "#4f5442", sh2: "#2e3a25",
    line: "#1d2317", snow: 0, h: 0.9, trees: true,
  },
  greensnow: {
    lit: "#aaa49a", lit2: "#6f7b52", sh: "#55574d", sh2: "#30392a",
    line: "#1f2219", snow: 0.36, h: 1.02, trees: true,
  },
};

/**
 * One massif: a main peak, sometimes a hazy shoulder behind and a low spur in front. Base centre at
 * (0, 0).
 */
export function paintMountain(g, upx, v, style) {
  const S = MTN[style] || MTN.rock;
  const r = rng(v * 104729 + style.length * 977 + 3);
  const px = 1 / upx;
  const H = S.h * (0.9 + r() * 0.16);
  const lean = r() < 0.5 ? -1 : 1;
  const peaks = [];
  if (r() < 0.65) {
    peaks.push({
      x: lean * (0.36 + r() * 0.1), h: H * (0.5 + r() * 0.2),
      wl: 0.34 + r() * 0.06, wr: 0.36 + r() * 0.06, haze: 0.24, y: -0.04,
    });
  }
  peaks.push({
    x: (r() - 0.5) * 0.1, h: H, wl: 0.48 + r() * 0.14, wr: 0.46 + r() * 0.14, haze: 0, y: 0,
  });
  if (r() < 0.45) {
    peaks.push({
      x: -lean * (0.36 + r() * 0.1), h: H * (0.3 + r() * 0.12),
      wl: 0.26, wr: 0.3, haze: 0, y: 0.07, foot: true,
    });
  }
  softShadow(g, 0.28, 0.04, 0.82, 0.17, 0.38);
  for (const p of peaks) {
    drawPeak(g, p, S, r, px);
  }
  // Scree: darken the lower slopes into the ground.
  g.save();
  g.globalCompositeOperation = "source-atop";
  const gr = g.createLinearGradient(0, -0.3, 0, 0.1);
  gr.addColorStop(0, "rgba(30,22,14,0)");
  gr.addColorStop(1, "rgba(30,22,14,.35)");
  g.fillStyle = gr;
  g.fillRect(-1.3, -0.3, 2.6, 0.6);
  g.restore();
  if (S.trees) {
    slopeTrees(g, S, r, px);
  }
}

/** A row of conifers along the foot of a green range. */
function slopeTrees(g, S, r, px) {
  const n = 5 + Math.floor(r() * 3);
  const ts = [];
  for (let k = 0; k < n; k++) {
    ts.push([(k / (n - 1) - 0.5) * 1.05 + (r() - 0.5) * 0.1, 0.03 + r() * 0.1, 0.17 + r() * 0.09]);
  }
  ts.sort((p, q) => p[1] - q[1]);
  for (const [tx, ty, th] of ts) {
    const pal = CONIF[Math.floor(r() * CONIF.length)];
    conifTree(g, tx, ty, th, pal, px, true, S.snow > 0 && r() < 0.4);
  }
}

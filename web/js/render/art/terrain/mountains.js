// Mountain massifs: a main peak with shoulders and spurs, in green, rock, arid, desert or snow.
import { rng } from "../sprites.js";
import { TAU, softShadow } from "./paint.js";
import { drawPeak } from "./peak.js";
import { CONIF, conifTree } from "./trees.js";

// Rock palettes. arid = Great Basin fault-block ranges (grey-brown, sage on the lower slopes, no
// snow); desert = the red rock of the Colorado Plateau (faint bedding only, so nothing reads as a
// striped pyramid).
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
  arid: {
    lit: "#c3b296", lit2: "#9a876b", sh: "#6b6052", sh2: "#4a4239",
    line: "#2b241c", snow: 0, h: 0.84, sage: true,
  },
  desert: {
    lit: "#cf9a6c", lit2: "#a8754e", sh: "#7b4c34", sh2: "#583626",
    line: "#361f13", snow: 0, h: 0.82, strata: true, sage: true,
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
  for (const p of peaks) drawPeak(g, p, S, r, px);
  // Scree: darken the lower slopes into the ground.
  g.save();
  g.globalCompositeOperation = "source-atop";
  const gr = g.createLinearGradient(0, -0.3, 0, 0.1);
  gr.addColorStop(0, "rgba(30,22,14,0)");
  gr.addColorStop(1, "rgba(30,22,14,.35)");
  g.fillStyle = gr;
  g.fillRect(-1.3, -0.3, 2.6, 0.6);
  g.restore();
  if (S.sage && upx > 24) slopeSage(g, r, px);
  if (S.trees) slopeTrees(g, S, r, px);
}

/** Sparse sagebrush and juniper dots on the lower slopes. */
function slopeSage(g, r, px) {
  for (let k = 0, n = 7 + Math.floor(r() * 6); k < n; k++) {
    const x = (r() - 0.5) * 1.05, y = -0.02 - r() * 0.16 * (1 - Math.abs(x));
    const br = Math.max(px * 1.4, 0.014 + r() * 0.01);
    g.fillStyle = "rgba(40,44,24,.55)";
    g.beginPath();
    g.arc(x + br * 0.4, y + br * 0.3, br, 0, TAU);
    g.fill();
    g.fillStyle = k % 3 ? "#7d8656" : "#5f6b45";
    g.beginPath();
    g.arc(x, y, br, 0, TAU);
    g.fill();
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

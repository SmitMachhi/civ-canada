// Lake Louise: the turquoise lake in its valley, forested slopes either side, the Victoria
// Glacier hanging in the notch at the far end under its peak, and the château on the near shore.
import { pine } from "./parks.js";
import { rockPeak } from "./landmarkParts.js";
import { fillInk, ink, poly } from "./paint.js";

export function paintLakeLouise(g, upx) {
  // the far peak and its glacier, behind everything
  rockPeak(g, upx, [-0.55, -0.2, -0.12, -1.22, 0.1, -1.05, 0.25, -1.18, 0.62, -0.2], -0.82);
  glacier(g, upx);
  slopes(g, upx);
  lake(g, upx);
  chateau(g, upx, 0.42, 0.34);
  pine(g, upx, -0.74, 0.46, 0.5);
  pine(g, upx, -0.56, 0.52, 0.38, "#3a6a3a");
  pine(g, upx, 0.84, 0.36, 0.42);
}

/** The Victoria Glacier: a white tongue spilling into the notch below the peak. */
function glacier(g, upx) {
  g.beginPath();
  g.moveTo(-0.36, -0.62);
  g.quadraticCurveTo(0.05, -0.86, 0.42, -0.6);
  g.quadraticCurveTo(0.22, -0.4, 0.06, -0.3);
  g.quadraticCurveTo(-0.14, -0.38, -0.36, -0.62);
  const gr = g.createLinearGradient(0, -0.86, 0, -0.3);
  gr.addColorStop(0, "#ffffff");
  gr.addColorStop(1, "#bfe0ec");
  fillInk(g, upx, gr, 0.8);
  g.strokeStyle = "rgba(110,160,190,.55)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (const x of [-0.12, 0.05, 0.2]) {
    g.moveTo(x - 0.04, -0.7);
    g.quadraticCurveTo(x, -0.52, x + 0.02, -0.38);
  }
  g.stroke();
}

/** The valley walls: a dark forested slope on the left, a rockier one on the right. */
function slopes(g, upx) {
  poly(g, [-0.98, 0.3, -0.9, -0.55, -0.62, -0.78, -0.32, -0.4, -0.08, -0.12, -0.2, 0.2]);
  fillInk(g, upx, "#3f6440", 1);
  poly(g, [0.98, 0.3, 0.96, -0.36, 0.7, -0.92, 0.48, -0.6, 0.18, -0.14, 0.3, 0.2]);
  fillInk(g, upx, "#58705a", 1);
  g.fillStyle = "rgba(255,255,255,.85)";
  poly(g, [0.7, -0.92, 0.79, -0.72, 0.68, -0.76, 0.6, -0.72]);
  g.fill();
  // a few dark firs along the left slope
  for (const [x, y, h] of [[-0.7, -0.2, 0.26], [-0.52, -0.08, 0.22], [-0.36, 0.0, 0.2]]) {
    pine(g, upx, x, y, h, "#2a4c2e");
  }
}

/** The lake: glacial turquoise, lighter toward the far shore, with the glacier's reflection. */
function lake(g, upx) {
  g.beginPath();
  g.moveTo(-0.92, 0.36);
  g.quadraticCurveTo(-0.6, -0.04, -0.12, -0.14);
  g.quadraticCurveTo(0.2, -0.16, 0.36, -0.06);
  g.quadraticCurveTo(0.8, 0.12, 0.92, 0.36);
  g.ellipse(0, 0.36, 0.92, 0.3, 0, 0, Math.PI);
  g.closePath();
  const gr = g.createLinearGradient(0, -0.16, 0, 0.6);
  gr.addColorStop(0, "#8fe0d8");
  gr.addColorStop(0.5, "#3cc0c4");
  gr.addColorStop(1, "#1d8ea6");
  fillInk(g, upx, gr, 0.9);
  g.fillStyle = "rgba(255,255,255,.35)";
  g.beginPath();
  g.ellipse(0.05, -0.02, 0.16, 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,.6)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (const [x, y] of [[-0.4, 0.2], [0.1, 0.32], [-0.1, 0.1]]) {
    g.moveTo(x - 0.12, y);
    g.lineTo(x + 0.12, y);
  }
  g.stroke();
}

/** The château on the near shore: a long cream block with rows of windows and a dark roof. */
function chateau(g, upx, x, y) {
  const w = 0.5, h = 0.26;
  poly(g, [x - w / 2, y, x + w / 2, y, x + w / 2, y - h, x - w / 2, y - h]);
  fillInk(g, upx, "#efe6d2", 0.9);
  poly(g, [x + w / 2, y, x + w / 2 + 0.1, y - 0.05, x + w / 2 + 0.1, y - h - 0.05,
    x + w / 2, y - h]);
  fillInk(g, upx, "#bdb29c", 0.8);
  poly(g, [x - w / 2 - 0.02, y - h, x + w / 2 + 0.02, y - h, x + w / 2 + 0.1, y - h - 0.05,
    x + w * 0.3, y - h - 0.14, x - w * 0.36, y - h - 0.12]);
  fillInk(g, upx, "#5d6670", 0.9);
  g.fillStyle = "rgba(60,64,72,.6)";
  for (const z of [0.07, 0.15]) {
    for (let k = 0; k < 6; k++) {
      g.fillRect(x - w / 2 + 0.04 + k * 0.075, y - h + z, 0.035, 0.04);
    }
  }
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.lineTo(x + w / 2 + 0.1, y - 0.05);
  ink(g, upx, 0.6);
}

// National park wonders of rock and forest: snow peaks, canyons and forests.
import { TAU, fillInk, ink, poly, roundTree } from "./paint.js";

export function pine(g, upx, x, y, h, col = "#2f5a32") {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y - h);
  g.lineTo(x + h * 0.32, y - h * 0.35);
  g.lineTo(x + h * 0.18, y - h * 0.35);
  g.lineTo(x + h * 0.38, y);
  g.lineTo(x - h * 0.38, y);
  g.lineTo(x - h * 0.18, y - h * 0.35);
  g.lineTo(x - h * 0.32, y - h * 0.35);
  g.closePath();
  g.fill();
  ink(g, upx, 0.8);
}

export function paintPeak(g, upx) {
  // mountain
  g.fillStyle = "#7a8494";
  g.beginPath();
  g.moveTo(-0.92, 0.36);
  g.lineTo(-0.3, -0.85);
  g.lineTo(-0.05, -0.45);
  g.lineTo(0.2, -1.05);
  g.lineTo(0.92, 0.36);
  g.closePath();
  g.fill();
  ink(g, upx, 1.1);
  // shaded flank
  g.fillStyle = "rgba(0,0,0,.18)";
  g.beginPath();
  g.moveTo(0.2, -1.05);
  g.lineTo(0.92, 0.36);
  g.lineTo(0.3, 0.36);
  g.lineTo(0.35, -0.4);
  g.closePath();
  g.fill();
  // snow caps
  g.fillStyle = "#f4f6fa";
  g.beginPath();
  g.moveTo(0.2, -1.05);
  g.lineTo(0.42, -0.62);
  g.lineTo(0.3, -0.68);
  g.lineTo(0.18, -0.58);
  g.lineTo(0.06, -0.7);
  g.closePath();
  g.moveTo(-0.3, -0.85);
  g.lineTo(-0.16, -0.58);
  g.lineTo(-0.28, -0.63);
  g.lineTo(-0.4, -0.62);
  g.closePath();
  g.fill();
  peakFoot(g, upx);
}

/** A waterfall into a pool at the foot of the peak, and pines. */
function peakFoot(g, upx) {
  g.fillStyle = "#cfe8f6";
  g.beginPath();
  g.moveTo(-0.08, -0.35);
  g.lineTo(0.06, -0.35);
  g.lineTo(0.12, 0.3);
  g.lineTo(-0.12, 0.3);
  g.closePath();
  g.fill();
  g.fillStyle = "#5fa8d8";
  g.beginPath();
  g.ellipse(0, 0.36, 0.32, 0.1, 0, 0, TAU);
  g.fill();
  // pines
  pine(g, upx, -0.62, 0.42, 0.52);
  pine(g, upx, -0.38, 0.48, 0.4, "#3a6a3a");
  pine(g, upx, 0.6, 0.44, 0.5);
}

export function paintCanyon(g, upx) {
  // far butte, then two mesas with a gorge and a river between
  poly(g, [-0.2, 0.1, -0.14, -0.86, 0.12, -0.92, 0.18, 0.1]);
  fillInk(g, upx, "#c98256", 0.9);
  const left = [-0.94, 0.36, -0.94, -0.3, -0.84, -0.44, -0.4, -0.44, -0.3, -0.3, -0.24, -0.1, -0.12,
      0.36];
  const right = [0.06, 0.36, 0.16, -0.5, 0.26, -0.66, 0.84, -0.66, 0.94, -0.5, 0.94, 0.36];
  for (const pts of [left, right]) {
    poly(g, pts);
    g.fillStyle = "#b85a34";
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = "rgba(255,214,160,.6)";
    g.lineWidth = Math.max(1 / upx, 0.05);
    g.beginPath();
    for (const y of [-0.42, -0.24, -0.04, 0.16]) { g.moveTo(-1, y); g.lineTo(1, y + 0.03); }
    g.stroke();
    g.fillStyle = "rgba(60,20,6,.22)";
    g.fillRect(pts === left ? -0.4 : 0.6, -1, 0.4, 2);
    g.restore();
    poly(g, pts);
    ink(g, upx, 1.1);
  }
  // gorge shadow and river
  poly(g, [-0.12, 0.36, -0.2, -0.05, 0.12, -0.05, 0.06, 0.36]);
  g.fillStyle = "#6a2e18";
  g.fill();
  poly(g, [-0.06, 0.36, -0.03, 0.02, 0.02, 0.02, 0.04, 0.36]);
  g.fillStyle = "#5fa8d8";
  g.fill();
}

export function paintForest(g, upx) {
  // a blue-green ridge in the haze, then a valley of pines and broadleaf trees
  g.beginPath();
  g.moveTo(-0.95, 0.3);
  g.bezierCurveTo(-0.7, -0.6, -0.35, -0.75, -0.05, -0.45);
  g.bezierCurveTo(0.2, -0.85, 0.65, -0.7, 0.95, 0.1);
  g.lineTo(0.95, 0.36); g.lineTo(-0.95, 0.36); g.closePath();
  fillInk(g, upx, "#5d7f86", 1);
  g.fillStyle = "rgba(236,242,246,.55)";
  g.beginPath(); g.ellipse(0, -0.12, 0.92, 0.13, 0, 0, TAU); g.fill();
  g.beginPath();
  g.moveTo(-0.95, 0.36);
  g.bezierCurveTo(-0.6, -0.05, -0.2, 0.0, 0.1, 0.08);
  g.bezierCurveTo(0.45, -0.08, 0.75, -0.02, 0.95, 0.2);
  g.lineTo(0.95, 0.4);
  g.lineTo(-0.95, 0.4);
  g.closePath();
  fillInk(g, upx, "#4d7a3c", 0.9);
  roundTree(g, upx, -0.2, 0.36, 0.34, "#c8742e");
  pine(g, upx, -0.66, 0.44, 0.62);
  pine(g, upx, -0.44, 0.48, 0.5, "#3a6a3a");
  roundTree(g, upx, 0.3, 0.42, 0.3, "#5f8f3e");
  pine(g, upx, 0.64, 0.42, 0.66);
  pine(g, upx, 0.06, 0.5, 0.42, "#2a5230");
}

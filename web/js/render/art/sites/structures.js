// Landmark motifs that are works of engineering: a bridge, a dam and a steel arch.
import { TAU, fillInk, ink, poly, water } from "./paint.js";
import { pine } from "./parks.js";

export function paintBridge(g, upx) {
  water(g, upx, 0.12);
  // headlands
  poly(g, [-0.96, 0.36, -0.96, -0.12, -0.7, -0.2, -0.5, 0.2, -0.5, 0.36]);
  fillInk(g, upx, "#6f8a4a", 0.9);
  poly(g, [0.96, 0.36, 0.96, -0.06, 0.72, -0.14, 0.52, 0.2, 0.52, 0.36]);
  fillInk(g, upx, "#6f8a4a", 0.9);
  const red = "#c0462e";
  // main cable and hangers
  g.strokeStyle = red;
  g.lineWidth = Math.max(1.2 / upx, 0.05);
  g.beginPath();
  g.moveTo(-0.96, -0.02);
  g.quadraticCurveTo(-0.66, -0.35, -0.44, -0.92);
  g.quadraticCurveTo(0, 0.0, 0.44, -0.92);
  g.quadraticCurveTo(0.66, -0.35, 0.96, -0.02);
  g.stroke();
  g.lineWidth = Math.max(0.7 / upx, 0.025);
  g.beginPath();
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.11, t = (x + 0.44) / 0.88,
        yc = (1 - t) * (1 - t) * -0.92 + 2 * (1 - t) * t * 0 + t * t * -0.92;
    g.moveTo(x, yc); g.lineTo(x, 0.04);
  }
  g.stroke();
  // deck
  g.beginPath(); g.rect(-0.96, 0.02, 1.92, 0.08);
  fillInk(g, upx, red, 0.9);
  // towers
  for (const tx of [-0.44, 0.44]) {
    g.beginPath(); g.rect(tx - 0.08, -1.02, 0.05, 1.24); g.rect(tx + 0.03, -1.02, 0.05, 1.24);
    g.rect(tx - 0.08, -0.98, 0.16, 0.05);
    g.rect(tx - 0.08, -0.62, 0.16, 0.05);
    g.rect(tx - 0.08, -0.28, 0.16, 0.05);
    fillInk(g, upx, red, 0.8);
  }
}

export function paintDam(g, upx) {
  // canyon walls, the reservoir behind, the curved wall and the river below
  poly(g, [-0.96, 0.36, -0.96, -0.74, -0.56, -0.8, -0.38, 0.36]);
  fillInk(g, upx, "#b8683e", 1);
  poly(g, [0.96, 0.36, 0.96, -0.74, 0.56, -0.8, 0.38, 0.36]);
  fillInk(g, upx, "#a85a34", 1);
  g.beginPath();
  g.moveTo(-0.6, -0.62);
  g.quadraticCurveTo(0, -0.74, 0.6, -0.62);
  g.lineTo(0.6, -0.5);
  g.lineTo(-0.6, -0.5);
  g.closePath();
  g.fillStyle = "#3f8cc0"; g.fill();
  g.beginPath();
  g.moveTo(-0.6, -0.56); g.quadraticCurveTo(0, -0.36, 0.6, -0.56);
  g.lineTo(0.4, 0.3); g.quadraticCurveTo(0, 0.42, -0.4, 0.3); g.closePath();
  g.fillStyle = "#d8d0c0"; g.fill();
  g.save(); g.clip();
  g.fillStyle = "rgba(0,0,0,.12)";
  g.fillRect(0.1, -1, 0.6, 2);
  g.strokeStyle = "rgba(80,70,60,.4)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (const y of [-0.3, -0.1, 0.1]) { g.moveTo(-0.6, y); g.quadraticCurveTo(0, y + 0.18, 0.6, y); }
  g.stroke();
  g.restore();
  g.beginPath();
  g.moveTo(-0.6, -0.56);
  g.quadraticCurveTo(0, -0.36, 0.6, -0.56);
  g.lineTo(0.4, 0.3);
  g.quadraticCurveTo(0, 0.42, -0.4, 0.3);
  g.closePath();
  ink(g, upx, 1.1);
  // intake towers
  for (const tx of [-0.48, 0.42]) {
    g.beginPath();
    g.rect(tx, -0.86, 0.08, 0.32);
    fillInk(g, upx, "#ece4d2", 0.8);
  }
  g.beginPath(); g.ellipse(0, 0.38, 0.3, 0.07, 0, 0, TAU);
  g.fillStyle = "#5fa8d8"; g.fill();
}

export function paintSteelArch(g, upx) {
  pine(g, upx, -0.82, 0.42, 0.34, "#4a7a3a");
  pine(g, upx, 0.82, 0.42, 0.34, "#4a7a3a");
  g.beginPath();
  g.moveTo(-0.72, 0.36);
  g.bezierCurveTo(-0.62, -0.7, -0.22, -1.32, 0, -1.32);
  g.bezierCurveTo(0.22, -1.32, 0.62, -0.7, 0.72, 0.36);
  g.lineTo(0.56, 0.36);
  g.bezierCurveTo(0.48, -0.6, 0.18, -1.14, 0, -1.14);
  g.bezierCurveTo(-0.18, -1.14, -0.48, -0.6, -0.56, 0.36);
  g.closePath();
  const gr = g.createLinearGradient(-0.7, 0, 0.7, 0);
  gr.addColorStop(0, "#f4f6f8"); gr.addColorStop(0.45, "#b8c0c8"); gr.addColorStop(1, "#7a848e");
  fillInk(g, upx, gr, 1.1);
}

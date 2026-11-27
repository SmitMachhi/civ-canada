// National park wonders of desert, hot springs and coast.
import { TAU, fillInk, ink, poly, star, water } from "./paint.js";
import { pine } from "./parks.js";

function joshua(g, upx, x, y, h) {
  g.strokeStyle = "#6a4e30";
  g.lineCap = "round";
  g.lineWidth = Math.max(1.6 / upx, h * 0.1);
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x, y - h * 0.55);
  g.moveTo(x, y - h * 0.5);
  g.quadraticCurveTo(x - h * 0.3, y - h * 0.55, x - h * 0.32, y - h * 0.85);
  g.moveTo(x, y - h * 0.55);
  g.quadraticCurveTo(x + h * 0.15, y - h * 0.7, x + h * 0.08, y - h * 0.95);
  g.moveTo(x, y - h * 0.45);
  g.quadraticCurveTo(x + h * 0.35, y - h * 0.45, x + h * 0.4, y - h * 0.7);
  g.stroke();
  for (const [tx, ty] of [[x - h * 0.32, y - h * 0.85], [x + h * 0.08, y - h * 0.95],
      [x + h * 0.4, y - h * 0.7]]) {
    star(g, tx, ty, h * 0.13, 7, 0.4);
    fillInk(g, upx, "#6f8f3a", 0.7);
  }
}

export function paintDesert(g, upx) {
  g.fillStyle = "#f0b04a";
  g.beginPath(); g.arc(0.56, -0.86, 0.2, 0, TAU); g.fill();
  g.beginPath();
  g.moveTo(-0.95, 0.36);
  g.bezierCurveTo(-0.6, -0.12, -0.25, -0.1, 0.05, 0.08);
  g.bezierCurveTo(0.35, -0.02, 0.7, -0.08, 0.95, 0.3);
  g.lineTo(0.95, 0.4);
  g.lineTo(-0.95, 0.4);
  g.closePath();
  fillInk(g, upx, "#d9b37a", 0.9);
  // granite boulders
  for (const [bx, by, r] of [[0.48, 0.18, 0.22], [0.7, 0.24, 0.15], [-0.62, 0.22, 0.14]]) {
    g.beginPath(); g.ellipse(bx, by, r, r * 0.8, 0, 0, TAU);
    fillInk(g, upx, "#b8916a", 0.8);
  }
  joshua(g, upx, -0.18, 0.4, 1.15);
  joshua(g, upx, 0.32, 0.34, 0.7);
}

export function paintGeyser(g, upx) {
  // a pale sinter mound, a rainbow hot pool and a steam plume
  g.beginPath();
  g.moveTo(-0.92, 0.36); g.bezierCurveTo(-0.6, 0.0, 0.6, 0.0, 0.92, 0.36); g.closePath();
  fillInk(g, upx, "#d8ccb4", 0.9);
  g.beginPath(); g.ellipse(-0.42, 0.24, 0.36, 0.1, 0, 0, TAU);
  g.fillStyle = "#e08a3a"; g.fill();
  g.beginPath(); g.ellipse(-0.42, 0.24, 0.27, 0.07, 0, 0, TAU);
  g.fillStyle = "#e8d65a"; g.fill();
  g.beginPath(); g.ellipse(-0.42, 0.24, 0.17, 0.045, 0, 0, TAU);
  g.fillStyle = "#2fa8c4"; g.fill();
  // plume
  const puffs = [[0.3, 0.06, 0.14], [0.28, -0.18, 0.18], [0.34, -0.46, 0.22], [0.24, -0.76, 0.26],
      [0.36, -1.06, 0.24], [0.16, -1.2, 0.18]];
  g.beginPath();
  for (const [px, py, r] of puffs) { g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); }
  g.fillStyle = "#f6f8fa";
  g.fill();
  g.lineWidth = 0.9 / upx;
  g.strokeStyle = "rgba(90,100,110,.55)";
  g.stroke();
  g.fillStyle = "rgba(150,165,180,.35)";
  g.beginPath(); g.arc(0.42, -0.5, 0.12, 0, TAU); g.arc(0.32, -0.8, 0.12, 0, TAU); g.fill();
  pine(g, upx, -0.78, 0.42, 0.46);
  pine(g, upx, 0.78, 0.44, 0.5);
}

export function paintCoast(g, upx) {
  water(g, upx, 0.24);
  // dune with sea grass
  g.beginPath();
  g.moveTo(-0.95, 0.32); g.bezierCurveTo(-0.6, 0.02, 0.1, 0.0, 0.55, 0.3); g.closePath();
  fillInk(g, upx, "#e2cc96", 0.9);
  g.strokeStyle = "#7a8a3a";
  g.lineWidth = Math.max(0.9 / upx, 0.04);
  g.beginPath();
  for (const x of [-0.7, -0.62, 0.26, 0.34]) {
    g.moveTo(x, 0.22);
    g.lineTo(x - 0.05, 0.06);
    g.moveTo(x, 0.22);
    g.lineTo(x + 0.05, 0.08);
  }
  g.stroke();
  // lighthouse
  poly(g, [-0.36, 0.14, -0.28, -0.82, -0.04, -0.82, 0.04, 0.14]);
  g.fillStyle = "#f4f1ea";
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#b8402e";
  g.fillRect(-0.4, -0.58, 0.5, 0.16);
  g.fillRect(-0.4, -0.22, 0.5, 0.16);
  g.restore();
  poly(g, [-0.36, 0.14, -0.28, -0.82, -0.04, -0.82, 0.04, 0.14]);
  ink(g, upx, 1);
  g.beginPath(); g.rect(-0.3, -1.02, 0.28, 0.2);
  fillInk(g, upx, "#f2d27a", 0.9);
  poly(g, [-0.36, -1.02, -0.16, -1.22, 0.04, -1.02]);
  fillInk(g, upx, "#3a3430", 0.9);
  // light beams
  g.fillStyle = "rgba(255,236,160,.45)";
  poly(g, [-0.02, -0.96, 0.7, -1.18, 0.7, -0.82]);
  g.fill();
}

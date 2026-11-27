// The coast wonder (marine conservation areas, seaside parks): sea, a dune and a lighthouse.
import { fillInk, ink, poly, water } from "./paint.js";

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

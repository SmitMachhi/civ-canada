// Land forts: a star fort with bastions, and a log palisade for the smaller posts.
import { TAU, flag, ink, star } from "./paint.js";

export function paintStarFort(g, upx, pal, tier) {
  // a five-bastion star fort seen at an angle (squashed vertically)
  g.save();
  g.translate(0, 0.25);
  g.scale(1, 0.62);
  g.beginPath();
  star(g, 0, 0, 1.0, 5, 0.62, -Math.PI / 2);
  g.fillStyle = "#6f6248";
  g.fill();
  g.restore();
  g.save();
  g.translate(0, 0.12);
  g.scale(1, 0.62);
  g.beginPath();
  star(g, 0, 0, 1.0, 5, 0.62, -Math.PI / 2);
  g.fillStyle = pal.wall;
  g.fill();
  ink(g, upx / 0.62 * 0.8, 1.1);
  // inner parade ground
  g.beginPath();
  star(g, 0, 0, 0.6, 5, 0.7, -Math.PI / 2);
  g.fillStyle = "#b9a878";
  g.fill();
  g.restore();
  // barracks blocks
  g.fillStyle = pal.accent;
  for (const [bx, by] of [[-0.3, 0.02], [0.08, 0.18]]) {
    g.beginPath();
    g.rect(bx, by - 0.14, 0.26, 0.14);
    g.fill();
    ink(g, upx, 0.8);
  }
  if (tier === "major") {
    // keep
    g.fillStyle = pal.wall;
    g.beginPath();
    g.rect(-0.18, -0.42, 0.36, 0.42);
    g.fill();
    ink(g, upx, 1);
    g.fillStyle = "#3a3020";
    for (let c = 0; c < 3; c++) g.fillRect(-0.18 + c * 0.14, -0.5, 0.08, 0.08);
    flag(g, upx, 0, -0.5, 0.7, pal.flag);
  } else {
    flag(g, upx, 0.05, 0.0, 0.62, pal.flag);
  }
}

export function paintPalisade(g, upx, pal, tier, chevron) {
  // a timber palisade ring around a blockhouse (Marines get a chevron banner, Guard / Reserve a
  // plain pennant)
  g.save();
  g.translate(0, 0.25);
  g.scale(1, 0.5);
  g.beginPath();
  g.arc(0, 0, 0.92, 0, TAU);
  g.fillStyle = "#8a7656";
  g.fill();
  ink(g, upx / 0.5 * 0.7, 1);
  g.beginPath();
  g.arc(0, -0.1, 0.72, 0, TAU);
  g.fillStyle = "#b7a47a";
  g.fill();
  g.restore();
  // stakes along the front arc
  g.fillStyle = "#6a4e2e";
  for (let a = 0.15; a < Math.PI - 0.1; a += 0.22) {
    const sx = Math.cos(a) * 0.92, sy = 0.25 + Math.sin(a) * 0.46;
    g.beginPath();
    g.moveTo(sx - 0.05, sy);
    g.lineTo(sx - 0.05, sy - 0.2);
    g.lineTo(sx, sy - 0.27);
    g.lineTo(sx + 0.05, sy - 0.2);
    g.lineTo(sx + 0.05, sy);
    g.closePath();
    g.fill();
  }
  // blockhouse
  g.fillStyle = pal.wall;
  g.beginPath();
  g.rect(-0.32, -0.25, 0.64, 0.42);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = pal.accent;
  g.beginPath();
  g.moveTo(-0.4, -0.22); g.lineTo(0, -0.52); g.lineTo(0.4, -0.22); g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#2e2618";
  g.fillRect(-0.07, -0.05, 0.14, 0.22);
  if (chevron) chevronBanner(g, upx, pal);
  else flag(g, upx, 0.55, 0.15, tier === "major" ? 0.85 : 0.65, pal.flag);
}

function chevronBanner(g, upx, pal) {
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = Math.max(1 / upx, 0.05);
  g.beginPath(); g.moveTo(0.6, 0.2); g.lineTo(0.6, -0.75); g.stroke();
  g.fillStyle = pal.accent;
  g.beginPath();
  g.moveTo(0.6, -0.75);
  g.lineTo(1.02, -0.75);
  g.lineTo(1.02, -0.28);
  g.lineTo(0.81, -0.4);
  g.lineTo(0.6, -0.28);
  g.closePath();
  g.fill();
  ink(g, upx, 0.8);
  g.strokeStyle = pal.flag;
  g.lineWidth = Math.max(1.2 / upx, 0.06);
  g.beginPath(); g.moveTo(0.66, -0.62); g.lineTo(0.81, -0.52); g.lineTo(0.96, -0.62); g.stroke();
}

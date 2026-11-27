// The university wonder and the generic landmark.
import { TAU, ink } from "./paint.js";

export function paintUniversity(g, upx, v) {
  const stone = "#e8dcc2", shade = "#c8b894";
  const roof = v === 1 ? "#8a3a2a" : v === 2 ? "#4a7650" : "#3e6a8a";
  // main hall
  g.fillStyle = stone;
  g.beginPath();
  g.rect(-0.82, -0.2, 1.3, 0.56);
  g.fill();
  ink(g, upx, 1);
  // portico columns
  g.fillStyle = shade;
  for (let c = 0; c < 5; c++) g.fillRect(-0.68 + c * 0.24, -0.08, 0.08, 0.42);
  // pediment
  g.fillStyle = stone;
  g.beginPath();
  g.moveTo(-0.9, -0.18); g.lineTo(-0.17, -0.52); g.lineTo(0.56, -0.18); g.closePath();
  g.fill();
  ink(g, upx, 1);
  // dome
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(-0.48, -0.42); g.bezierCurveTo(-0.46, -0.95, 0.12, -0.95, 0.14, -0.42); g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#f2d27a";
  g.beginPath(); g.arc(-0.17, -0.86, 0.06, 0, TAU); g.fill();
  // bell tower
  g.fillStyle = stone;
  g.beginPath();
  g.rect(0.52, -0.82, 0.3, 1.18);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(0.48, -0.8); g.lineTo(0.67, -1.22); g.lineTo(0.86, -0.8); g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.beginPath(); g.arc(0.67, -0.6, 0.09, 0, TAU);
  g.fillStyle = "#fbf4e0"; g.fill(); ink(g, upx, 0.8);
  g.fillStyle = "#3a2e20";
  g.fillRect(0.62, -0.38, 0.1, 0.16);
  // steps
  g.fillStyle = "#d4c6a6";
  g.fillRect(-0.86, 0.32, 1.38, 0.08);
}

export function paintLandmark(g, upx, v) {
  const stone = "#ece2cc";
  if (v === 1) memorialArch(g, upx, stone);
  else if (v === 2) rotunda(g, upx, stone);
  else obelisk(g, upx, stone);
}

/** A tall memorial arch. */
function memorialArch(g, upx, stone) {
  g.fillStyle = stone;
  g.beginPath();
  g.moveTo(-0.7, 0.36); g.lineTo(-0.7, -0.72); g.lineTo(0.7, -0.72); g.lineTo(0.7, 0.36);
  g.lineTo(0.3, 0.36);
  g.lineTo(0.3, -0.1);
  g.bezierCurveTo(0.3, -0.46, -0.3, -0.46, -0.3, -0.1);
  g.lineTo(-0.3, 0.36);
  g.closePath();
  g.fill();
  ink(g, upx, 1.1);
  g.fillStyle = "#d6c8a8";
  g.fillRect(-0.76, -0.86, 1.52, 0.16);
  g.strokeStyle = "rgba(28,20,10,.9)";
  g.lineWidth = 1 / upx;
  g.strokeRect(-0.76, -0.86, 1.52, 0.16);
}

/** A domed rotunda memorial. */
function rotunda(g, upx, stone) {
  g.fillStyle = stone;
  g.beginPath();
  g.rect(-0.72, -0.25, 1.44, 0.6);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#cfc0a0";
  for (let c = 0; c < 6; c++) g.fillRect(-0.62 + c * 0.24, -0.18, 0.08, 0.5);
  g.fillStyle = "#e2d6bc";
  g.beginPath();
  g.moveTo(-0.62, -0.25); g.bezierCurveTo(-0.6, -1.0, 0.6, -1.0, 0.62, -0.25); g.closePath();
  g.fill();
  ink(g, upx, 1);
}

/** An obelisk in front of a low colonnade. */
function obelisk(g, upx, stone) {
  g.fillStyle = "#d8ccb0";
  g.beginPath();
  g.rect(-0.85, -0.05, 1.7, 0.4);
  g.fill();
  ink(g, upx, 0.9);
  g.fillStyle = "#c4b694";
  for (let c = 0; c < 7; c++) g.fillRect(-0.78 + c * 0.24, 0.02, 0.07, 0.3);
  g.fillStyle = stone;
  g.beginPath();
  g.moveTo(-0.14, 0.36);
  g.lineTo(-0.09, -0.98);
  g.lineTo(0, -1.12);
  g.lineTo(0.09, -0.98);
  g.lineTo(0.14, 0.36);
  g.closePath();
  g.fill();
  ink(g, upx, 1.1);
  g.fillStyle = "rgba(0,0,0,.14)";
  g.beginPath();
  g.moveTo(0, -1.12);
  g.lineTo(0.09, -0.98);
  g.lineTo(0.14, 0.36);
  g.lineTo(0.02, 0.36);
  g.closePath();
  g.fill();
}

// The university wonder and the historic site (a Parks Canada national historic site).
import { TAU, flag, ink } from "./paint.js";

function roofColor(v) {
  if (v === 1) {
    return "#8a3a2a";
  }
  return v === 2 ? "#4a7650" : "#3e6a8a";
}

export function paintUniversity(g, upx, v) {
  const stone = "#e8dcc2", shade = "#c8b894";
  const roof = roofColor(v);
  // main hall
  g.fillStyle = stone;
  g.beginPath();
  g.rect(-0.82, -0.2, 1.3, 0.56);
  g.fill();
  ink(g, upx, 1);
  // portico columns
  g.fillStyle = shade;
  for (let c = 0; c < 5; c++) {
    g.fillRect(-0.68 + c * 0.24, -0.08, 0.08, 0.42);
  }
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

/**
 * A historic site: a round stone tower of the kind that guards Kingston, Halifax and Québec (a
 * Martello tower), with a parapet, a door and a red flag. One motif for every historic site: the
 * data says "historic site", not what kind.
 */
export function paintHistoric(g, upx) {
  const stone = "#ddd0b2", shade = "rgba(90,70,40,.28)";
  // tapered round body, its top as an ellipse
  g.fillStyle = stone;
  g.beginPath();
  g.moveTo(-0.56, 0.34);
  g.lineTo(-0.46, -0.52);
  g.ellipse(0, -0.52, 0.46, 0.14, 0, Math.PI, 0);
  g.lineTo(0.56, 0.34);
  g.ellipse(0, 0.34, 0.56, 0.16, 0, 0, Math.PI);
  g.closePath();
  g.fill();
  ink(g, upx, 1.1);
  // shading on the right, stone courses
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(0.18, 0.48);
  g.lineTo(0.16, -0.38);
  g.lineTo(0.46, -0.52);
  g.lineTo(0.56, 0.34);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(90,70,40,.45)";
  g.lineWidth = Math.max(0.8 / upx, 0.03);
  for (const y of [0.08, -0.2]) {
    g.beginPath();
    g.ellipse(0, y, 0.52 - (0.34 - y) * 0.1, 0.15, 0, 0, Math.PI);
    g.stroke();
  }
  // parapet with embrasures
  g.fillStyle = "#cbbd9c";
  g.beginPath();
  g.ellipse(0, -0.56, 0.5, 0.16, 0, 0, TAU);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#3a3020";
  for (const x of [-0.3, 0, 0.3]) {
    g.fillRect(x - 0.05, -0.5, 0.1, 0.08);
  }
  // door
  g.beginPath();
  g.arc(-0.08, 0.2, 0.1, Math.PI, 0);
  g.lineTo(0.02, 0.36);
  g.lineTo(-0.18, 0.36);
  g.closePath();
  g.fillStyle = "#4a3624";
  g.fill();
  flag(g, upx, 0.06, -0.62, 0.62, "#c8302c");
}

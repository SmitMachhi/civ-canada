// Landmark motifs that are monuments: a statue, a mission, a mound, adobe and carved rock.
import { TAU, fillInk, poly } from "./paint.js";
import { pine } from "./parks.js";

export function paintStatue(g, upx) {
  // pedestal
  poly(g, [-0.42, 0.36, -0.42, 0.06, -0.3, -0.02, 0.3, -0.02, 0.42, 0.06, 0.42, 0.36]);
  fillInk(g, upx, "#d8ccb0", 1);
  g.fillStyle = "rgba(0,0,0,.12)";
  g.fillRect(0.12, 0.04, 0.28, 0.32);
  const cu = "#6fae9a";
  // robe
  poly(g, [-0.26, -0.02, -0.18, -0.62, -0.04, -0.76, 0.1, -0.74, 0.2, -0.58, 0.24, -0.02]);
  fillInk(g, upx, cu, 1);
  g.strokeStyle = "rgba(30,70,60,.55)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  g.moveTo(-0.1, -0.6);
  g.lineTo(-0.14, -0.04);
  g.moveTo(0.06, -0.62);
  g.lineTo(0.1, -0.04);
  g.stroke();
  // raised arm and torch
  poly(g, [0.06, -0.72, 0.16, -0.76, 0.26, -1.12, 0.18, -1.14]);
  fillInk(g, upx, cu, 0.9);
  g.beginPath();
  g.moveTo(0.22, -1.14);
  g.quadraticCurveTo(0.12, -1.3, 0.24, -1.42);
  g.quadraticCurveTo(0.36, -1.28, 0.26, -1.14);
  g.closePath();
  fillInk(g, upx, "#f2b63a", 0.8);
  // tablet
  poly(g, [-0.3, -0.5, -0.14, -0.54, -0.1, -0.28, -0.26, -0.24]);
  fillInk(g, upx, "#5f9e8a", 0.8);
  // head and crown
  g.beginPath(); g.arc(-0.02, -0.86, 0.1, 0, TAU);
  fillInk(g, upx, cu, 0.9);
  g.strokeStyle = cu;
  g.lineWidth = Math.max(1 / upx, 0.04);
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI * (0.18 + 0.16 * k);
    g.moveTo(-0.02 + 0.1 * Math.cos(a), -0.88 + 0.1 * Math.sin(a));
    g.lineTo(-0.02 + 0.22 * Math.cos(a), -0.88 + 0.22 * Math.sin(a));
  }
  g.stroke();
}

export function paintMission(g, upx) {
  const stone = "#e6d6b2";
  g.beginPath();
  g.moveTo(-0.8, 0.36); g.lineTo(-0.8, -0.3); g.lineTo(-0.3, -0.3);
  g.bezierCurveTo(-0.28, -0.6, -0.14, -0.66, -0.12, -0.84);
  g.quadraticCurveTo(0, -0.96, 0.12, -0.84);
  g.bezierCurveTo(0.14, -0.66, 0.28, -0.6, 0.3, -0.3);
  g.lineTo(0.8, -0.3);
  g.lineTo(0.8, 0.36);
  g.closePath();
  fillInk(g, upx, stone, 1.1);
  g.fillStyle = "rgba(120,90,50,.18)";
  g.fillRect(0.4, -0.3, 0.4, 0.66);
  // cornice
  g.fillStyle = "#cdbb94";
  g.fillRect(-0.84, -0.34, 1.68, 0.07);
  // arched door
  g.beginPath();
  g.moveTo(-0.16, 0.36);
  g.lineTo(-0.16, 0.0);
  g.arc(0, 0.0, 0.16, Math.PI, 0);
  g.lineTo(0.16, 0.36);
  g.closePath();
  fillInk(g, upx, "#4a3420", 0.9);
  // niches and windows
  g.fillStyle = "#8a7656";
  for (const x of [-0.5, 0.5]) {
    g.beginPath();
    g.moveTo(x - 0.07, 0.12);
    g.lineTo(x - 0.07, -0.08);
    g.arc(x, -0.08, 0.07, Math.PI, 0);
    g.lineTo(x + 0.07, 0.12);
    g.closePath();
    g.fill();
  }
  g.beginPath(); g.arc(0, -0.5, 0.07, 0, TAU); g.fill();
  // columns either side of the door
  g.fillStyle = "#d4c29c";
  for (const x of [-0.3, -0.24, 0.2, 0.26]) g.fillRect(x, -0.22, 0.04, 0.58);
}

export function paintMound(g, upx) {
  // a flat-topped earthen platform mound with a stair and a thatched temple house
  poly(g, [-0.92, 0.36, -0.52, -0.38, 0.52, -0.38, 0.92, 0.36]);
  fillInk(g, upx, "#7f9048", 1.1);
  g.fillStyle = "rgba(40,50,10,.18)";
  poly(g, [0.52, -0.38, 0.92, 0.36, 0.5, 0.36]);
  g.fill();
  poly(g, [-0.1, 0.36, -0.06, -0.38, 0.06, -0.38, 0.1, 0.36]);
  g.fillStyle = "#b89a62";
  g.fill();
  g.strokeStyle = "rgba(80,60,30,.6)";
  g.lineWidth = 0.7 / upx;
  g.beginPath();
  for (let y = -0.28; y < 0.36; y += 0.12) { g.moveTo(-0.1, y); g.lineTo(0.1, y); }
  g.stroke();
  g.beginPath(); g.rect(-0.3, -0.66, 0.6, 0.28);
  fillInk(g, upx, "#b0844e", 0.9);
  poly(g, [-0.42, -0.62, 0, -1.0, 0.42, -0.62]);
  fillInk(g, upx, "#c9a860", 0.9);
  g.fillStyle = "#3a2a18";
  g.fillRect(-0.06, -0.56, 0.12, 0.18);
}

export function paintAdobe(g, upx) {
  const mud = "#c89466", shade = "#a8764c";
  const blocks = [[-0.86, -0.06, 0.7, 0.42], [-0.6, -0.42, 0.62, 0.36], [-0.34, -0.74, 0.5, 0.32],
      [-0.16, -0.06, 0.6, 0.42], [0.3, -0.34, 0.58, 0.7]];
  for (const [x, y, w, h] of blocks) {
    g.beginPath(); g.rect(x, y, w, h);
    fillInk(g, upx, mud, 1);
    g.fillStyle = shade;
    g.fillRect(x + w - 0.08, y, 0.08, h);
  }
  // vigas (roof beams)
  g.strokeStyle = "#4a3420";
  g.lineWidth = Math.max(1 / upx, 0.035);
  g.beginPath();
  for (const [x, y, w] of blocks) for (let k = 1; k < 4; k++) {
    const vx = x + (w * k) / 4;
    g.moveTo(vx, y + 0.06);
    g.lineTo(vx + 0.05, y + 0.08);
  }
  g.stroke();
  // doors and windows
  g.fillStyle = "#3a2618";
  for (const [x, y] of [[-0.7, 0.12], [-0.4, -0.26], [0.02, 0.1], [0.5, -0.16],
      [-0.18, -0.6]]) g.fillRect(x, y, 0.1, 0.14);
  // ladder
  g.strokeStyle = "#7a5a34";
  g.lineWidth = Math.max(1 / upx, 0.03);
  g.beginPath();
  g.moveTo(0.14, 0.36); g.lineTo(0.22, -0.2); g.moveTo(0.26, 0.36); g.lineTo(0.34, -0.2);
  for (let k = 0; k < 5; k++) {
    const y = 0.28 - k * 0.11;
    g.moveTo(0.15 + k * 0.015, y);
    g.lineTo(0.27 + k * 0.015, y);
  }
  g.stroke();
}

export function paintCarved(g, upx) {
  // a granite ridge with four carved heads
  g.beginPath();
  g.moveTo(-0.95, 0.36);
  g.lineTo(-0.9, -0.3);
  g.lineTo(-0.7, -0.62);
  g.lineTo(-0.3, -0.86);
  g.lineTo(0.1, -0.9);
  g.lineTo(0.5, -0.76);
  g.lineTo(0.8, -0.5); g.lineTo(0.95, -0.1); g.lineTo(0.95, 0.36); g.closePath();
  fillInk(g, upx, "#8f959c", 1.1);
  // talus
  g.beginPath(); g.moveTo(-0.9, 0.36); g.quadraticCurveTo(0, -0.02, 0.9, 0.36); g.closePath();
  g.fillStyle = "#b0aaa0"; g.fill();
  for (const [hx, hy, r] of [[-0.54, -0.42, 0.17], [-0.2, -0.5, 0.18], [0.12, -0.48, 0.16],
      [0.44, -0.4, 0.16]]) {
    g.beginPath(); g.ellipse(hx, hy, r * 0.8, r, 0, 0, TAU);
    fillInk(g, upx, "#c6c8c8", 0.9);
    g.fillStyle = "rgba(40,44,50,.35)";
    g.beginPath(); g.ellipse(hx + r * 0.3, hy + r * 0.1, r * 0.35, r * 0.8, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(40,44,50,.5)";
    g.fillRect(hx - r * 0.4, hy - r * 0.2, r * 0.25, r * 0.12);
    g.fillRect(hx + r * 0.1, hy - r * 0.2, r * 0.25, r * 0.12);
  }
  pine(g, upx, -0.72, 0.42, 0.42);
  pine(g, upx, 0.66, 0.44, 0.46);
  pine(g, upx, 0.84, 0.4, 0.36, "#3a6a3a");
}

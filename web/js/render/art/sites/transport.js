// Landmark motifs of transport history: a launch gantry, the first flight, the golden spike.
import { TAU, fillInk, poly } from "./paint.js";

export function paintGantry(g, upx) {
  // pad
  poly(g, [-0.8, 0.36, -0.7, 0.2, 0.7, 0.2, 0.8, 0.36]);
  fillInk(g, upx, "#9aa0a6", 0.9);
  // lattice tower
  const red = "#c04a32";
  g.strokeStyle = red;
  g.lineWidth = Math.max(1 / upx, 0.04);
  g.beginPath();
  g.moveTo(-0.58, 0.2); g.lineTo(-0.58, -1.12); g.moveTo(-0.3, 0.2); g.lineTo(-0.3, -1.12);
  for (let y = 0.2; y > -1.1; y -= 0.22) {
    g.moveTo(-0.58, y);
    g.lineTo(-0.3, y - 0.22);
    g.moveTo(-0.58, y - 0.22);
    g.lineTo(-0.3, y);
    g.moveTo(-0.58, y);
    g.lineTo(-0.3, y);
  }
  g.moveTo(-0.3, -0.7); g.lineTo(0.02, -0.7); g.moveTo(-0.3, -0.36); g.lineTo(0.02, -0.36);
  g.stroke();
  g.beginPath(); g.rect(-0.64, -1.2, 0.4, 0.08);
  fillInk(g, upx, red, 0.8);
  // rocket
  g.beginPath();
  g.moveTo(0.1, 0.14);
  g.lineTo(0.1, -0.84);
  g.quadraticCurveTo(0.1, -1.14, 0.22, -1.3);
  g.quadraticCurveTo(0.34, -1.14, 0.34, -0.84);
  g.lineTo(0.34, 0.14);
  g.closePath();
  fillInk(g, upx, "#f4f1ea", 1);
  g.fillStyle = "#2a2e36";
  g.fillRect(0.1, -0.5, 0.24, 0.06);
  poly(g, [0.1, 0.14, 0.1, -0.12, 0.0, 0.18]);
  fillInk(g, upx, "#2a2e36", 0.8);
  poly(g, [0.34, 0.14, 0.34, -0.12, 0.44, 0.18]);
  fillInk(g, upx, "#2a2e36", 0.8);
  // exhaust cloud
  g.beginPath();
  for (const [cx, cy, r] of [[0.0, 0.3, 0.12], [0.22, 0.3, 0.16], [0.46, 0.3, 0.12]]) {
    g.moveTo(cx + r, cy);
    g.arc(cx, cy, r, 0, TAU);
  }
  g.fillStyle = "rgba(240,240,236,.9)";
  g.fill();
}

export function paintFlight(g, upx) {
  // a grassy dune with the granite pylon, and a large early biplane banking over it
  g.beginPath();
  g.moveTo(-0.95, 0.36);
  g.bezierCurveTo(-0.5, -0.3, 0.5, -0.3, 0.95, 0.36);
  g.closePath();
  fillInk(g, upx, "#a8b46a", 1);
  poly(g, [-0.5, -0.04, -0.46, -0.6, -0.4, -0.66, -0.34, -0.6, -0.3, -0.04]);
  fillInk(g, upx, "#e4dccc", 1);
  g.save();
  g.translate(0.22, -0.86);
  g.rotate(-0.22);
  const W = 0.78, wingH = 0.1;
  // struts between the wings
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = Math.max(1.1 / upx, 0.04);
  g.beginPath();
  for (const dx of [-0.6, -0.3, 0.3, 0.6]) { g.moveTo(dx * W, -0.2); g.lineTo(dx * W, 0.04); }
  g.stroke();
  // lower wing, fuselage and tail, upper wing (canvas-covered, dark outline so it reads at small
  // size)
  g.beginPath(); g.rect(-W, 0.02, W * 2, wingH);
  fillInk(g, upx, "#e8d9a8", 1.1);
  poly(g, [-0.16, -0.06, 0.62, -0.02, 0.62, 0.06, -0.16, 0.1]);
  fillInk(g, upx, "#8a5a32", 1);
  poly(g, [0.54, -0.22, 0.68, -0.22, 0.68, 0.06, 0.58, 0.06]);
  fillInk(g, upx, "#e8d9a8", 1); // rudder
  g.beginPath(); g.rect(-W, -0.24, W * 2, wingH);
  fillInk(g, upx, "#f1e6bf", 1.1);
  // propellers
  g.fillStyle = "#3a2c1c";
  g.fillRect(-0.24, -0.16, 0.05, 0.3);
  g.restore();
}

export function paintSpike(g, upx) {
  // desert ground, a rail line meeting in the middle, a small steam engine, and the gold spike
  // standing tall
  g.beginPath();
  g.moveTo(-0.95, 0.36);
  g.bezierCurveTo(-0.5, -0.12, 0.5, -0.12, 0.95, 0.36);
  g.closePath();
  fillInk(g, upx, "#c8b27a", 1);
  // ties and rails, a little perspective
  g.fillStyle = "#6a4a2c";
  for (let k = -4; k <= 4; k++) g.fillRect(k * 0.19 - 0.03, 0.02, 0.06, 0.18);
  g.strokeStyle = "#2e2c2a";
  g.lineWidth = Math.max(1.2 / upx, 0.045);
  g.beginPath();
  g.moveTo(-0.86, 0.06);
  g.lineTo(0.86, 0.06);
  g.moveTo(-0.86, 0.16);
  g.lineTo(0.86, 0.16);
  g.stroke();
  // locomotive on the left, facing the spike
  g.beginPath(); g.rect(-0.86, -0.3, 0.34, 0.32);
  fillInk(g, upx, "#3a2e2a", 1); // cab
  g.beginPath(); g.rect(-0.54, -0.2, 0.36, 0.22);
  fillInk(g, upx, "#2a2a30", 1); // boiler
  poly(g, [-0.36, -0.2, -0.4, -0.5, -0.24, -0.5, -0.28, -0.2]);
  fillInk(g, upx, "#2a2a30", 1); // funnel stack
  poly(g, [-0.18, -0.04, -0.06, 0.06, -0.18, 0.06]);
  fillInk(g, upx, "#b8433a", 0.9); // cow-catcher
  g.fillStyle = "#c9a45c";
  g.fillRect(-0.82, -0.26, 0.12, 0.1); // cab window glint
  // the golden spike
  poly(g, [0.28, -1.12, 0.44, -1.12, 0.42, -0.98, 0.39, 0.06, 0.36, 0.14, 0.33, 0.06, 0.3, -0.98]);
  fillInk(g, upx, "#f0c848", 1.1);
  g.fillStyle = "rgba(255,250,220,.7)";
  g.fillRect(0.32, -0.96, 0.03, 0.9);
}

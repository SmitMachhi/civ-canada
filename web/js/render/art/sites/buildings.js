// Landmark motifs that are buildings: a ballpark, a brick hall and a historic quarter.
import { TAU, fillInk, poly } from "./paint.js";

export function paintBallpark(g, upx) {
  // a brick grandstand bowl around a green diamond, with light towers
  g.beginPath(); g.ellipse(0, 0.0, 0.92, 0.42, 0, 0, TAU);
  fillInk(g, upx, "#9a3e2e", 1.1);
  g.beginPath(); g.ellipse(0, 0.02, 0.74, 0.3, 0, 0, TAU);
  g.fillStyle = "#3f7a3a";
  g.fill();
  g.strokeStyle = "#2f6a2c";
  g.lineWidth = Math.max(1.4 / upx, 0.06);
  g.stroke();
  poly(g, [0, 0.26, -0.24, 0.06, 0, -0.08, 0.24, 0.06]);
  g.fillStyle = "#c89a62";
  g.fill();
  poly(g, [0, 0.2, -0.16, 0.06, 0, -0.03, 0.16, 0.06]);
  g.fillStyle = "#4f8a42";
  g.fill();
  // scoreboard
  g.beginPath(); g.rect(-0.22, -0.68, 0.44, 0.26);
  fillInk(g, upx, "#2f5a34", 0.9);
  g.fillStyle = "#f4f1ea";
  for (let k = 0; k < 4; k++) g.fillRect(-0.16 + k * 0.09, -0.6, 0.05, 0.08);
  g.fillStyle = "#3a2a1c";
  g.fillRect(-0.02, -0.42, 0.04, 0.1);
  // light towers
  for (const tx of [-0.8, 0.8]) {
    g.fillStyle = "#3a3430";
    g.fillRect(tx - 0.025, -0.9, 0.05, 0.9);
    g.beginPath(); g.rect(tx - 0.14, -1.02, 0.28, 0.14);
    fillInk(g, upx, "#f6e8a0", 0.8);
  }
}

export function paintBrickHall(g, upx) {
  const brick = "#a5503a";
  g.beginPath(); g.rect(-0.9, -0.24, 1.8, 0.6);
  fillInk(g, upx, brick, 1);
  g.fillStyle = "#f4efe2";
  for (const x of [-0.78, -0.58, -0.38, 0.28, 0.48, 0.68]) {
    g.fillRect(x, -0.14, 0.1, 0.14);
    g.fillRect(x, 0.12, 0.1, 0.14);
  }
  // tower
  g.beginPath(); g.rect(-0.18, -0.62, 0.36, 0.98);
  fillInk(g, upx, brick, 1);
  g.beginPath();
  g.moveTo(-0.08, 0.36);
  g.lineTo(-0.08, 0.14);
  g.arc(0, 0.14, 0.08, Math.PI, 0);
  g.lineTo(0.08, 0.36);
  g.closePath();
  g.fillStyle = "#3a2418"; g.fill();
  g.fillStyle = "#f4efe2";
  g.fillRect(-0.05, -0.44, 0.1, 0.18);
  // white belfry and spire
  g.beginPath(); g.rect(-0.14, -0.9, 0.28, 0.28);
  fillInk(g, upx, "#f4f1ea", 0.9);
  g.beginPath(); g.arc(0, -0.76, 0.06, 0, TAU); g.fillStyle = "#3a3430"; g.fill();
  g.beginPath(); g.rect(-0.1, -1.06, 0.2, 0.16);
  fillInk(g, upx, "#f4f1ea", 0.9);
  poly(g, [-0.08, -1.06, 0, -1.4, 0.08, -1.06]);
  fillInk(g, upx, "#f4f1ea", 0.9);
  // roof line
  g.fillStyle = "#5a3a2e";
  g.fillRect(-0.92, -0.3, 0.74, 0.07);
  g.fillRect(0.18, -0.3, 0.74, 0.07);
}

export function paintQuarter(g, upx) {
  // a cathedral front (stone towers, slate spires, crosses) behind a row of balconied townhouses
  g.beginPath(); g.rect(-0.46, -0.62, 0.92, 0.4);
  fillInk(g, upx, "#d9ccb2", 0.9); // nave front
  for (const [x, w, top] of [[-0.46, 0.22, -0.86], [0.24, 0.22, -0.86], [-0.12, 0.24, -0.98]]) {
    g.beginPath(); g.rect(x, top, w, -top - 0.22);
    fillInk(g, upx, "#e4d8c0", 0.9); // stone tower
    g.fillStyle = "#3e3a36";
    g.fillRect(x + w * 0.32, top + 0.1, w * 0.36, 0.14); // belfry opening
    const tip = top - (x === -0.12 ? 0.42 : 0.34);
    poly(g, [x - 0.02, top, x + w / 2, tip, x + w + 0.02, top]);
    fillInk(g, upx, "#4c5866", 0.9); // slate spire
    g.strokeStyle = "#2a2622";
    g.lineWidth = Math.max(1.1 / upx, 0.04);
    g.beginPath(); // cross finial
    g.moveTo(x + w / 2, tip); g.lineTo(x + w / 2, tip - 0.16);
    g.moveTo(x + w / 2 - 0.05, tip - 0.1); g.lineTo(x + w / 2 + 0.05, tip - 0.1);
    g.stroke();
  }
  const houses = [[-0.9, "#e8b96a"], [-0.3, "#8fb8a8"], [0.3, "#d88a7a"]];
  for (const [x, col] of houses) {
    g.beginPath(); g.rect(x, -0.3, 0.6, 0.66);
    fillInk(g, upx, col, 1);
    g.fillStyle = "#2f4a3a";
    for (const dx of [0.08, 0.34]) {
      g.fillRect(x + dx, -0.22, 0.18, 0.18);
      g.fillRect(x + dx, 0.08, 0.18, 0.24);
    }
    // iron balcony
    g.strokeStyle = "#1c1a18";
    g.lineWidth = Math.max(1 / upx, 0.035);
    g.beginPath();
    g.moveTo(x + 0.02, 0.0);
    g.lineTo(x + 0.58, 0.0);
    g.moveTo(x + 0.02, -0.08);
    g.lineTo(x + 0.58, -0.08);
    for (let k = 0; k <= 8; k++) {
      g.moveTo(x + 0.04 + k * 0.065, -0.08);
      g.lineTo(x + 0.04 + k * 0.065, 0.0);
    }
    g.stroke();
    g.fillStyle = "#4a3a2e";
    g.fillRect(x - 0.02, -0.34, 0.64, 0.06);
  }
}

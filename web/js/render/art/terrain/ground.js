// Flat ground covers: marsh pools, ice and dry cracked earth.
import { rng } from "../sprites.js";
import { TAU, blobPath, hexClip, poly } from "./paint.js";

export function paintMarsh(g, upx, v) {
  const r = rng(v * 211 + 41);
  const px = 1 / upx;
  hexClip(g, 0.94);
  // Boggy vegetation mottling.
  for (let k = 0; k < 7; k++) {
    blobPath(g, (r() - 0.5) * 1.3, (r() - 0.5) * 1.4, 0.16 + r() * 0.12, 0.1 + r() * 0.08, r);
    g.fillStyle = k % 2 ? "rgba(30,64,34,.28)" : "rgba(140,170,90,.22)";
    g.fill();
  }
  // Pools: dark water with a shallow rim and sky glints.
  const pools = [];
  const n = 3 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    pools.push([(r() - 0.5) * 1.05, (r() - 0.5) * 1.1, 0.1 + r() * 0.12, 0.05 + r() * 0.05]);
  }
  for (const [x, y, rx, ry] of pools) marshPool(g, x, y, rx, ry, r, px, upx);
  // Reed and cattail clumps along the pool edges.
  const clumps = pools.flatMap(([x, y, rx, ry]) => [
    [x - rx * 0.9, y + ry * 0.6], [x + rx * 0.8, y + ry * 0.9],
  ]);
  clumps.sort((p, q) => p[1] - q[1]);
  for (const [cx, cy] of clumps) marshReeds(g, cx, cy, r, px, upx);
}

/** One marsh pool: dark water with a shallow rim, sky glints and (up close) lily pads. */
function marshPool(g, x, y, rx, ry, r, px, upx) {
  const seed = Math.floor(r() * 1e6);
  const shape = () => blobPath(g, x, y, rx, ry, rng(seed), 10, 0.35);
  shape();
  g.strokeStyle = "rgba(124,150,96,.55)";
  g.lineWidth = Math.max(px * 2.5, 0.025);
  g.stroke();
  const gr = g.createLinearGradient(0, y - ry, 0, y + ry);
  gr.addColorStop(0, "#2c6170");
  gr.addColorStop(1, "#4a8c98");
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = "rgba(25,45,28,.6)";
  g.lineWidth = Math.max(px, 0.008);
  g.stroke();
  g.strokeStyle = "rgba(235,250,255,.75)";
  g.lineWidth = Math.max(px * 1.1, 0.01);
  g.beginPath();
  g.moveTo(x - rx * 0.5, y - ry * 0.25);
  g.lineTo(x - rx * 0.15, y - ry * 0.25);
  g.moveTo(x + rx * 0.05, y + ry * 0.15);
  g.lineTo(x + rx * 0.25, y + ry * 0.15);
  g.stroke();
  if (upx > 40) {
    g.fillStyle = "#6f9a48";
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(x + (r() - 0.5) * rx, y + (r() - 0.3) * ry * 0.8, 0.014, 0.4, TAU);
      g.fill();
    }
  }
}

/** A clump of reeds and cattails standing at (cx, cy). */
function marshReeds(g, cx, cy, r, px, upx) {
  const m = 6 + Math.floor(r() * 4);
  const lw = Math.max(px * 1.1, 0.009);
  for (let k = 0; k < m; k++) {
    const bx = cx + (r() - 0.5) * 0.08, hh = 0.09 + r() * 0.09, lean = (r() - 0.5) * 0.05;
    g.strokeStyle = k % 3 ? "#5c7a36" : "#3c5626";
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(bx, cy);
    g.quadraticCurveTo(bx + lean * 0.3, cy - hh * 0.6, bx + lean, cy - hh);
    g.stroke();
    if (upx > 34 && k % 3 === 0) {
      g.fillStyle = "#6b4528";
      g.beginPath();
      g.ellipse(bx + lean * 0.9, cy - hh * 0.92, lw * 1.2, Math.max(0.022, px * 2.5), 0, 0, TAU);
      g.fill();
    }
  }
}

export function paintIce(g, upx, v) {
  const r = rng(v * 541 + 3);
  const px = 1 / upx;
  hexClip(g, 0.94);
  for (let k = 0; k < 7; k++) {
    const x = (r() - 0.5) * 1.4, y = (r() - 0.5) * 1.6, w = 0.25 + r() * 0.25;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - 0.08, x + w, y);
    g.strokeStyle = "rgba(255,255,255,.75)";
    g.lineWidth = Math.max(px * 1.5, 0.014);
    g.stroke();
    g.beginPath();
    g.moveTo(x - w * 0.9, y + 0.02);
    g.quadraticCurveTo(x, y - 0.05, x + w * 0.9, y + 0.02);
    g.strokeStyle = "rgba(110,145,190,.35)";
    g.lineWidth = Math.max(px * 1.5, 0.016);
    g.stroke();
  }
  for (let k = 0; k < 3; k++) {
    let x = (r() - 0.5) * 1.2, y = (r() - 0.5) * 1.2;
    const pts = [[x, y]];
    for (let n = 0; n < 4; n++) pts.push([(x += 0.08 + r() * 0.06), (y += (r() - 0.5) * 0.1)]);
    for (const [col, off] of [["rgba(255,255,255,.8)", -px], ["rgba(60,95,140,.6)", 0]]) {
      g.beginPath();
      pts.forEach(([px2, py2], n) => (n ? g.lineTo(px2, py2 + off) : g.moveTo(px2, py2 + off)));
      g.strokeStyle = col;
      g.lineWidth = Math.max(px, 0.01);
      g.stroke();
    }
  }
  if (upx > 40) {
    g.fillStyle = "rgba(255,255,255,.95)";
    for (let k = 0; k < 6; k++) {
      const x = (r() - 0.5) * 1.3, y = (r() - 0.5) * 1.5, s = 0.02 + r() * 0.015;
      poly(g, [
        [x, y - s], [x + s * 0.25, y - s * 0.25], [x + s, y], [x + s * 0.25, y + s * 0.25],
        [x, y + s], [x - s * 0.25, y + s * 0.25], [x - s, y], [x - s * 0.25, y - s * 0.25],
      ]);
      g.fill();
    }
  }
}

export function paintCracks(g, upx, v) {
  const r = rng(v * 467 + 13);
  const px = 1 / upx;
  hexClip(g, 0.92);
  const gr = g.createRadialGradient(-0.2, -0.2, 0.05, 0, 0, 0.9);
  gr.addColorStop(0, "rgba(255,250,236,.22)");
  gr.addColorStop(1, "rgba(255,250,236,0)");
  g.fillStyle = gr;
  g.fillRect(-1, -1.1, 2, 2.2);
  const walk = (x, y, a, n, depth) => {
    const pts = [[x, y]];
    for (let k = 0; k < n; k++) {
      a += (r() - 0.5) * 1.1;
      pts.push([(x += Math.cos(a) * 0.09), (y += Math.sin(a) * 0.09)]);
      if (depth < 2 && r() < 0.25) walk(x, y, a + (r() < 0.5 ? 1.2 : -1.2), 3, depth + 1);
    }
    for (const [col, off] of [["rgba(255,250,235,.3)", px], ["rgba(80,64,48,.4)", 0]]) {
      g.beginPath();
      pts.forEach(([px2, py2], k) => {
        if (k) g.lineTo(px2 + off, py2 + off);
        else g.moveTo(px2 + off, py2 + off);
      });
      g.strokeStyle = col;
      g.lineWidth = Math.max(px, 0.008);
      g.stroke();
    }
  };
  for (let k = 0; k < 5; k++) walk((r() - 0.5) * 1.4, (r() - 0.5) * 1.6, r() * TAU, 7, 0);
}

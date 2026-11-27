// Small dry-land stamps: grass tufts, sage, cacti, boulders and dunes.
import { rng } from "../sprites.js";
import { TAU, poly, softShadow } from "./paint.js";

export function paintTuft(g, upx, v, kind) {
  const r = rng(v * 97 + kind.length * 13 + 3);
  const px = 1 / upx;
  softShadow(g, 0.05, 0.005, 0.13, 0.035, 0.26);
  const n = 11;
  const tips = [];
  for (let k = 0; k < n; k++) {
    const bx = (r() - 0.5) * 0.13, lean = bx * 0.9 + (r() - 0.5) * 0.1, hh = 0.11 + r() * 0.1;
    const wd = Math.max(0.011, px * 1.3);
    g.beginPath();
    g.moveTo(bx - wd, 0);
    g.quadraticCurveTo(bx + lean * 0.25, -hh * 0.6, bx + lean, -hh);
    g.quadraticCurveTo(bx + lean * 0.25 + wd * 0.6, -hh * 0.55, bx + wd, 0);
    g.closePath();
    g.fillStyle = k < n * 0.4 ? "#3f5a22" : k < n * 0.75 ? "#6f9238" : "#a8c660";
    g.fill();
    tips.push([bx + lean, -hh]);
  }
  if (kind === "flowers") {
    const cols = ["#f4dc5c", "#fbf6ea", "#c79ade", "#f0a04a"];
    for (let k = 0; k < 4; k++) {
      const [tx, ty] = tips[n - 1 - k];
      g.fillStyle = cols[(v + k) % cols.length];
      g.beginPath();
      g.arc(tx, ty, Math.max(0.014, px * 1.4), 0, TAU);
      g.fill();
    }
  }
}

export function paintSage(g, upx, v) {
  const r = rng(v * 151 + 9);
  const px = 1 / upx;
  const blobs = [];
  const n = 3 + Math.floor(r() * 2);
  for (let k = 0; k < n; k++) blobs.push([(r() - 0.5) * 0.18, -(r() * 0.04), 0.035 + r() * 0.025]);
  blobs.sort((p, q) => p[1] - q[1]);
  for (const [bx, by, br] of blobs) {
    softShadow(g, bx + br * 0.8, by + 0.005, br * 1.4, br * 0.45, 0.28);
  }
  for (const [bx, by, br] of blobs) {
    const cy = by - br * 0.8;
    g.beginPath();
    g.arc(bx, cy, br + px * 1.1, 0, TAU);
    g.fillStyle = "rgba(48,52,28,.75)";
    g.fill();
    const gr = g.createRadialGradient(bx - br * 0.4, cy - br * 0.45, br * 0.05, bx, cy, br);
    gr.addColorStop(0, "#d2d6a4");
    gr.addColorStop(0.45, "#97a06d");
    gr.addColorStop(1, "#5c6743");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(bx, cy, br, 0, TAU);
    g.fill();
  }
}

export function paintCactus(g, upx, v) {
  const r = rng(v * 173 + 21);
  const px = 1 / upx;
  const H = 0.2 + r() * 0.07, W = 0.04;
  softShadow(g, 0.07, 0.0, 0.12, 0.03, 0.3);
  const armL = r() < 0.8, armR = r() < 0.8;
  const ya = -H * (0.45 + r() * 0.15), yb = -H * (0.55 + r() * 0.15);
  const stems = [[[0, 0], [0, -H]]];
  if (armR) stems.push([[0, ya], [0.065, ya], [0.065, ya - 0.07]]);
  if (armL) stems.push([[0, yb], [-0.055, yb], [-0.055, yb - 0.055]]);
  const strokeAll = (width, style) => {
    g.strokeStyle = style;
    g.lineWidth = width;
    for (const s of stems) {
      g.beginPath();
      s.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  };
  strokeAll(W + px * 2.2, "#1f3518");
  const gr = g.createLinearGradient(-0.08, 0, 0.09, 0);
  gr.addColorStop(0, "#9cc777");
  gr.addColorStop(0.5, "#5f8f46");
  gr.addColorStop(1, "#365a2b");
  strokeAll(W, gr);
  g.save();
  g.translate(-W * 0.22, 0);
  strokeAll(Math.max(W * 0.18, px), "rgba(210,240,170,.6)");
  g.restore();
}

export function paintRocks(g, upx, v) {
  const r = rng(v * 199 + 31);
  const px = 1 / upx;
  const n = 2 + Math.floor(r() * 2);
  const rocks = [];
  for (let k = 0; k < n; k++) rocks.push([(r() - 0.5) * 0.2, -r() * 0.04, 0.04 + r() * 0.04]);
  rocks.sort((p, q) => p[1] - q[1]);
  for (const [bx, by, br] of rocks) {
    softShadow(g, bx + br * 0.7, by + 0.005, br * 1.4, br * 0.4, 0.3);
  }
  for (const [bx, by, br] of rocks) {
    const pts = [];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      const f = 0.8 + r() * 0.35;
      pts.push([bx + Math.cos(a) * br * f, by + Math.min(0, Math.sin(a) * br * 1.1 * f)]);
    }
    poly(g, pts);
    g.strokeStyle = "rgba(35,28,22,.8)";
    g.lineWidth = px * 2;
    g.stroke();
    g.fillStyle = "#71675a";
    g.fill();
    g.save();
    g.clip();
    poly(g, [
      [bx - br * 1.2, by - br * 1.3], [bx + br * 0.25, by - br * 1.3],
      [bx - br * 0.1, by - br * 0.3], [bx - br * 1.2, by - br * 0.1],
    ]);
    g.fillStyle = "#b9ad99";
    g.fill();
    g.restore();
  }
}

export function paintDune(g, upx, v) {
  const r = rng(v * 223 + 7);
  const px = 1 / upx;
  const w = 0.32 + r() * 0.08, h = 0.1 + r() * 0.04, cx = (r() - 0.5) * 0.08;
  softShadow(g, 0.1, 0.03, w * 1.1, 0.05, 0.18);
  const body = new Path2D();
  body.moveTo(-w, 0.02);
  body.quadraticCurveTo(cx - w * 0.4, -h * 1.1, cx + 0.04, -h);
  body.quadraticCurveTo(cx + w * 0.5, -h * 0.6, w, 0.03);
  body.quadraticCurveTo(0, 0.07, -w, 0.02);
  let gr = g.createLinearGradient(-w, -h, w * 0.3, 0.05);
  gr.addColorStop(0, "#f2e1b0");
  gr.addColorStop(1, "#d3b37a");
  g.fillStyle = gr;
  g.fill(body);
  // Slip face in shade.
  const slip = new Path2D();
  slip.moveTo(cx + 0.04, -h);
  slip.quadraticCurveTo(cx + w * 0.5, -h * 0.6, w, 0.03);
  slip.quadraticCurveTo(cx + w * 0.35, 0.02, cx + 0.1, -h * 0.25);
  slip.closePath();
  gr = g.createLinearGradient(cx, -h, w, 0);
  gr.addColorStop(0, "#a27c4a");
  gr.addColorStop(1, "#c29d66");
  g.fillStyle = gr;
  g.fill(slip);
  g.beginPath();
  g.moveTo(-w * 0.6, -h * 0.55);
  g.quadraticCurveTo(cx - w * 0.3, -h * 1.05, cx + 0.04, -h);
  g.quadraticCurveTo(cx + w * 0.5, -h * 0.6, w * 0.9, 0.02);
  g.strokeStyle = "rgba(255,250,228,.8)";
  g.lineWidth = Math.max(px * 1.2, 0.01);
  g.stroke();
  if (upx > 40) {
    g.strokeStyle = "rgba(160,120,70,.35)";
    g.lineWidth = px;
    for (let k = 1; k <= 3; k++) {
      g.beginPath();
      g.moveTo(-w * 0.8 + k * 0.08, 0.01 - k * 0.012);
      g.quadraticCurveTo(-w * 0.4 + k * 0.05, -h * 0.4 - k * 0.01, cx - 0.05 + k * 0.02, -h * 0.5);
      g.stroke();
    }
  }
}

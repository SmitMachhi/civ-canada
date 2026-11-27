// Shared helpers for the site sprites: stamping a sprite, ink outlines, shadows, stars, flags,
// polygons, round trees and water.
import { bucketPx, deviceScale, getSprite, drawSprite } from "../sprites.js";

export const TAU = Math.PI * 2;

export function stamp(ctx, key, x, y, size, box, paint) {
  const k = size / 2;
  const upx = bucketPx(deviceScale(ctx) * k, { min: 3, max: 220 });
  const spr = getSprite(key, upx, box, paint);
  drawSprite(ctx, spr, x, y, k);
}

export function ink(g, upx, wPx = 1.1, col = "rgba(28,20,10,.92)") {
  g.lineWidth = wPx / upx;
  g.strokeStyle = col;
  g.stroke();
}

export function groundShadow(g, y = 0.72, rx = 0.95, ry = 0.24, a = 0.3) {
  g.fillStyle = `rgba(18,12,4,${a})`;
  g.beginPath();
  g.ellipse(0, y, rx, ry, 0, 0, TAU);
  g.fill();
}

export function star(g, x, y, r, n = 5, inner = 0.45, rot = -Math.PI / 2) {
  for (let k = 0; k < n * 2; k++) {
    const a = rot + (k * Math.PI) / n;
    const rr = k % 2 ? r * inner : r;
    k ? g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : g.moveTo(x + rr * Math.cos(a),
        y + rr * Math.sin(a));
  }
  g.closePath();
}

export function flag(g, upx, x, y, h, col) {
  g.strokeStyle = "#3a2c1c";
  g.lineWidth = Math.max(1 / upx, 0.05);
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x, y - h);
  g.stroke();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y - h); g.quadraticCurveTo(x + 0.22, y - h - 0.05, x + 0.4, y - h + 0.05);
  g.lineTo(x + 0.4, y - h + 0.25); g.quadraticCurveTo(x + 0.22, y - h + 0.18, x, y - h + 0.22);
  g.closePath();
  g.fill();
  ink(g, upx, 0.8);
}

export function poly(g, pts) {
  g.beginPath();
  for (let k = 0; k < pts.length; k += 2) {
    (k ? g.lineTo : g.moveTo).call(g, pts[k], pts[k + 1]);
  }
  g.closePath();
}

export function fillInk(g, upx, fill, w = 1) {
  g.fillStyle = fill;
  g.fill();
  ink(g, upx, w);
}

export function roundTree(g, upx, x, y, r, col = "#4f7a3a") {
  g.fillStyle = "#5a3e24";
  g.fillRect(x - r * 0.12, y - r * 0.9, r * 0.24, r * 0.9);
  g.beginPath();
  g.arc(x, y - r * 1.2, r * 0.7, 0, TAU);
  fillInk(g, upx, col, 0.8);
}

export function water(g, upx, y0 = 0.2) {
  g.beginPath();
  g.ellipse(0, 0.36, 0.96, 0.33, 0, 0, TAU);
  g.save();
  g.clip();
  g.fillStyle = "#4f9ccc";
  g.fillRect(-1, y0, 2, 1);
  g.strokeStyle = "rgba(230,245,255,.75)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  for (const [x, y] of [[-0.6, y0 + 0.14], [0.1, y0 + 0.24], [0.5, y0 + 0.12],
      [-0.25, y0 + 0.32]]) {
    g.moveTo(x - 0.14, y);
    g.quadraticCurveTo(x - 0.07, y - 0.05, x, y);
    g.quadraticCurveTo(x + 0.07, y + 0.05, x + 0.14, y);
  }
  g.stroke();
  g.restore();
}

// Shared sprite helpers for the improvement stamps: stamping, a ground shadow, ink strokes.
import { bucketPx, deviceScale, getSprite, drawSprite } from "../sprites.js";

/**
 * Stamp a sprite of an art box (art units: 1 = half the glyph's size) at (x, y), sizeU user units
 * across.
 */
export function stamp(ctx, key, x, y, size, box, paint) {
  const k = size / 2; // user units per art unit
  const upx = bucketPx(deviceScale(ctx) * k, { min: 3, max: 200 });
  const spr = getSprite(key, upx, box, paint);
  drawSprite(ctx, spr, x, y, k);
}

export const BOX = { x0: -1.25, y0: -1.25, x1: 1.25, y1: 1.25 };

export function shadow(g, y = 0.78, rx = 0.9, ry = 0.22, a = 0.32) {
  g.fillStyle = `rgba(20,14,6,${a})`;
  g.beginPath();
  g.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

export function inkStroke(g, upx, wPx = 1.1, col = "rgba(28,20,10,.9)") {
  g.lineWidth = wPx / upx;
  g.strokeStyle = col;
  g.stroke();
}

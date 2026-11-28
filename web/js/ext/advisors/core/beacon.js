// The hover beacon: while a dashboard hovers a place, a gold ring (at least 10 css px) marks its
// centre with its name; when the centre is outside the free map area, an arrow on the area's edge
// points at it instead. Drawn by a screen-space overlay that link.js registers.
import { mapArea } from "./frame.js";

const GOLD = "#ffd36a";
const INK = "rgba(12,8,2,.9)";

function label(ctx, text, x, y, area) {
  const tw = ctx.measureText(text).width;
  const lx = Math.max(area.x0 + 6 + tw / 2, Math.min(area.x1 - 6 - tw / 2, x));
  const ly = Math.max(area.y0 + 10, Math.min(area.y1 - 10, y));
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(10,8,4,.92)";
  ctx.strokeText(text, lx, ly);
  ctx.fillStyle = "#fff3c4";
  ctx.fillText(text, lx, ly);
}

function ring(ctx, cx, cy, r, p) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.1);
  g.addColorStop(0, "rgba(255,211,106,.28)");
  g.addColorStop(1, "rgba(255,211,106,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r + p * r * 1.3, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255,211,106,${(0.85 * (1 - p)).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3c4";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function arrow(ctx, ax, ay, ang) {
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-7, -9);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 9);
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** t = {box (km), label}; pulse 0..1 (the reduced-motion still frame is 0.35). */
export function drawBeacon(ctx, app, t, pulse) {
  if (!t) {
    return;
  }
  const cam = app.cam;
  const [sx0, sy0] = cam.toScreen(t.box.x0, t.box.y0);
  const [sx1, sy1] = cam.toScreen(t.box.x1, t.box.y1);
  const w = sx1 - sx0, h = sy1 - sy0;
  const cx = (sx0 + sx1) / 2, cy = (sy0 + sy1) / 2;
  const area = mapArea(app);
  const inside = cx >= area.x0 + 4 && cx <= area.x1 - 4 && cy >= area.y0 + 4
    && cy <= area.y1 - 4;
  ctx.save();
  ctx.font = "600 12px -apple-system, 'Segoe UI', system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (inside && Math.max(w, h) <= 64) {
    const r = Math.max(10, Math.hypot(w, h) / 2 + 5);
    ring(ctx, cx, cy, r, pulse);
    if (t.label) {
      label(ctx, t.label, cx, cy - r - 12, area);
    }
  } else if (inside && t.label) {
    label(ctx, t.label, cx, Math.max(area.y0 + 14, sy0 - 12), area);
  } else if (t.label) {
    const ax = Math.max(area.x0 + 22, Math.min(area.x1 - 22, cx));
    const ay = Math.max(area.y0 + 22, Math.min(area.y1 - 22, cy));
    arrow(ctx, ax, ay, Math.atan2(cy - ay, cx - ax));
    label(ctx, `${t.label} (off screen)`, ax, ay + (cy > ay ? -18 : 18), area);
  }
  ctx.restore();
}

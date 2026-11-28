// Trade routes in the trailer: glowing goods moving along them and a glowing stroke along one.
import { setShadow } from "./paint.js";

function along(pts, len, t) {
  let goal = len * t;
  for (let k = 2; k < pts.length; k += 2) {
    const l = Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
    if (goal <= l || k === pts.length - 2) {
      const f = l ? Math.min(1, goal / l) : 0;
      return [pts[k - 2] + (pts[k] - pts[k - 2]) * f, pts[k - 1] + (pts[k + 1] - pts[k - 1]) * f];
    }
    goal -= l;
  }
  return [pts[0], pts[1]];
}

/**
 * Glowing goods moving along the trade routes (both directions: FAF flows are summed both ways).
 * toScreen(x, y) → output px. sec = shot time (s). reveal 0..1 grows each route from its start.
 */
export function caravans(ctx, routes, toScreen, sec, alpha, kpx = 1) {
  if (alpha <= 0 || !routes?.length) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "lighter";
  for (const rt of routes) {
    if (!rt.pts || !(rt.len > 0)) {
      continue;
    }
    const r = (rt.top ? 4.5 : 3.2) * kpx * (0.8 + 0.4 * (rt.weight ?? 0.5));
    const spacingKm = 420;
    const n = Math.max(1, Math.round(rt.len / spacingKm));
    const speed = 300; // km per second
    for (let i = 0; i < n; i++) {
      for (const dir of [1, -1]) {
        let f = ((sec * speed) / rt.len + i / n + (dir < 0 ? 0.5 / n : 0)) % 1;
        if (dir < 0) {
          f = 1 - f;
        }
        const [x, y] = along(rt.pts, rt.len, f);
        const [sx, sy] = toScreen(x, y);
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2.6);
        g.addColorStop(0, "rgba(255,248,224,.95)");
        g.addColorStop(0.3, "rgba(255,206,110,.4)");
        g.addColorStop(1, "rgba(255,170,60,0)");
        ctx.fillStyle = g;
        ctx.fillRect(sx - r * 2.6, sy - r * 2.6, r * 5.2, r * 5.2);
      }
    }
  }
  ctx.restore();
}

/** A glowing, pulsing stroke along one route (the one a caption names). */
export function routeGlow(ctx, rt, toScreen, sec, alpha, widthPx = 8) {
  if (alpha <= 0 || !rt?.pts) {
    return;
  }
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let k = 0; k < rt.pts.length; k += 2) {
    const [x, y] = toScreen(rt.pts[k], rt.pts[k + 1]);
    if (k) {
      ctx.lineTo(x, y);
    } else {
      ctx.moveTo(x, y);
    }
  }
  const pulse = 0.75 + 0.25 * Math.sin(sec * 5);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha * 0.5 * pulse;
  ctx.strokeStyle = "rgba(255,190,90,1)";
  ctx.lineWidth = widthPx * 3;
  setShadow(ctx, "rgba(255,200,110,1)", widthPx * 3);
  ctx.stroke();
  setShadow(ctx, "transparent", 0);
  ctx.globalAlpha = alpha * pulse;
  ctx.strokeStyle = "rgba(255,244,214,1)";
  ctx.lineWidth = widthPx;
  ctx.stroke();
  ctx.restore();
}

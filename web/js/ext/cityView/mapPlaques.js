// The City View's district plaques: where each stands on screen, its rect, and how it is drawn.
import { drawIcon, hasIcon } from "../../icons.js";
import { SANS, clip, hexScreen, roundRect, tentMark } from "./mapShapes.js";

const plaqueText = (d) => `${clip(d.short || "", 18)}${d.lq != null ? ` ×${d.lq.toFixed(1)}` : ""}`;

const plaqueFont = (r) => `600 ${Math.round(Math.min(11, Math.max(9, r * 0.32)))}px ${SANS}`;

// Districts (real, from districts.json; schematic positions): hex plaques with the industry icon
// and, nearer, its name and LQ, as [d, sx, sy, r, label].
export function collectPlaques(m, g, cam, Rpx, onScreen) {
  const plaques = [];
  if (Rpx < 9) {
    return plaques;
  }
  const r = Math.max(9, Math.min(30, Rpx * 0.42));
  const label = Rpx >= 36;
  const lift = Rpx >= 18 ? Rpx * 0.12 : 0; // room for the tile-yield pill below
  for (const d of m.placed) {
    const [sx, sy] = cam.toScreen(g.cx(d.cell), g.cy(d.cell));
    if (onScreen(sx, sy, r * 3)) {
      plaques.push([d, sx, sy - lift, r, label]);
    }
  }
  if (m.inCity.length && m.city.cell != null && Rpx >= 22) {
    // Small metros: the remaining districts in a row across the lower part of the city's hex.
    const [cx, cy] = cam.toScreen(g.cx(m.city.cell), g.cy(m.city.cell));
    const n = m.inCity.length;
    const rMax = Math.max(8, Math.min(15, Rpx * 0.17));
    const step = Math.min(rMax * 2.3, (Rpx * 1.6) / Math.max(1, n));
    const rr = Math.max(6, Math.min(rMax, step / 2.15));
    m.inCity.forEach((d, k) => plaques.push([d, cx + (k - (n - 1) / 2) * step, cy + Rpx * 0.62, rr,
      false]));
  }
  return plaques;
}

export function plaqueRect(ctx, d, sx, sy, r, label) {
  if (!label) {
    return { x: sx - r, y: sy - r, w: 2 * r, h: 2 * r };
  }
  ctx.font = plaqueFont(r);
  const tw = ctx.measureText(plaqueText(d)).width + 10;
  return {
    x: Math.min(sx - r, sx - tw / 2), y: sy - r, w: Math.max(2 * r, tw), h: r * 0.98 + 7 + r,
  };
}

export function drawPlaque(ctx, mine, d, sx, sy, r, label) {
  let txt = "", tw = 0;
  if (label) {
    ctx.font = plaqueFont(r);
    txt = plaqueText(d);
    tw = ctx.measureText(txt).width + 10;
  }
  const rect = label
    ? { x: Math.min(sx - r, sx - tw / 2), y: sy - r, w: Math.max(2 * r, tw), h: r * 0.98 + 7 + r }
    : { x: sx - r, y: sy - r, w: 2 * r, h: 2 * r };
  if (!mine(rect)) {
    return;
  }
  hexScreen(ctx, sx, sy, r);
  const grd = ctx.createLinearGradient(sx, sy - r, sx, sy + r);
  grd.addColorStop(0, d.color);
  grd.addColorStop(1, "rgba(10,14,20,.92)");
  ctx.fillStyle = grd;
  ctx.globalAlpha = 0.92;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = "#120d06";
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = "#e8c77a";
  ctx.stroke();
  const iy = sy - (label ? r * 0.08 : 0);
  const drawn = d.icon && hasIcon(d.icon)
    && drawIcon(ctx, d.icon, sx, iy, r * 1.05, { bg: d.color });
  if (!drawn) {
    tentMark(ctx, sx, iy, r);
  }
  if (!label) {
    return;
  }
  const ty = sy + r * 0.98;
  roundRect(ctx, sx - tw / 2, ty - 7, tw, 14, 7);
  ctx.fillStyle = "rgba(8,12,18,.92)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(232,199,122,.7)";
  ctx.stroke();
  ctx.fillStyle = "#f3e6c4";
  ctx.textAlign = "center";
  ctx.fillText(txt, sx, ty + 0.5);
}

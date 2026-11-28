// The trailer's cards and labels: title and end cards, captions, chips, the lens legend and a
// pulsing ring.
import { drawIcon, hasIcon } from "../../js/icons.js";
import { easeOut, smooth } from "./ease.js";
import {
  GOLD, GOLD_HI, INK, INK_DIM, SANS, SERIF, bottomShade, emblem, goldText, ornament, plainText,
      spacing,
} from "./paint.js";

/** k: 0..1 reveal progress (the title's tracking eases in). */
export function titleCard(ctx, W, H, cfg, alpha, k = 1) {
  if (alpha <= 0) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  const cy = H * 0.46;
  emblem(ctx, W / 2, cy - 170, 38);
  goldText(ctx, cfg.title.toUpperCase(), W / 2, cy, 118, { track: 0.06 + 0.06 * easeOut(k) });
  ornament(ctx, W / 2, cy + 44, 360, smooth(k * 1.4 - 0.2));
  if (cfg.subtitle) {
    plainText(ctx, cfg.subtitle, W / 2, cy + 108, `italic 46px ${SERIF}`, INK,
        { track: 0.5 });
  }
  ctx.restore();
}

export function endCard(ctx, W, H, cfg, lines, alpha, k = 1) {
  if (alpha <= 0) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  const cy = H * 0.42;
  emblem(ctx, W / 2, cy - 160, 36);
  goldText(ctx, cfg.name, W / 2, cy, 104, { track: 0.06 });
  ornament(ctx, W / 2, cy + 40, 340);
  if (cfg.subtitle) {
    plainText(ctx, cfg.subtitle, W / 2, cy + 102, `italic 42px ${SERIF}`, INK,
        { track: 0.4 });
  }
  ctx.globalAlpha = alpha * smooth(k * 2);
  plainText(ctx, lines.facts, W / 2, cy + 196, `600 38px ${SANS}`, GOLD_HI, { track: 1.5 });
  const cta = cfg.url || lines.fallback;
  if (cta) {
    ctx.globalAlpha = alpha * smooth(k * 2 - 0.4);
    plainText(ctx, cta, W / 2, cy + 290, `600 ${cfg.url ? 54 : 44}px ${SANS}`, "#ffffff",
        { track: cfg.url ? 1 : 3 });
  }
  ctx.restore();
}

/**
 * Lower-left caption: {kicker (small caps, gold), title (big serif), sub (sans), source (small)}.
 * `p` is the reveal progress used to slide it up.
 */
export function caption(ctx, W, H, c, alpha, p = 1) {
  if (alpha <= 0) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  bottomShade(ctx, W, H, 420, 0.9);
  const x = 96;
  let y = H - 92 + (1 - easeOut(p)) * 30;
  if (c.source) {
    plainText(ctx, c.source, x, y, `500 30px ${SANS}`, "#cfc29f", { align: "left", track: 0.5 });
    y -= 58;
  }
  if (c.sub) {
    plainText(ctx, c.sub, x, y, `600 42px ${SANS}`, INK, { align: "left" });
    y -= 70;
  }
  if (c.title) {
    goldText(ctx, c.title, x, y, 78, { align: "left", track: 0.03 });
    y -= 92;
  }
  if (c.kicker) {
    ctx.fillStyle = GOLD;
    ctx.fillRect(x, y - 13, 46, 3);
    plainText(ctx, c.kicker.toUpperCase(), x + 62, y, `600 28px ${SANS}`, GOLD_HI, { align: "left",
        track: 5 });
  }
  ctx.restore();
}

/** A pill chip with an icon medallion: {icon, label, sub}. Returns its height. (x, y) = top-left.
 * */
export function chip(ctx, x, y, c, alpha, { size = 1 } = {}) {
  if (alpha <= 0) {
    return 0;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  const h = 76 * size, ic = 58 * size;
  ctx.font = `bold ${36 * size}px ${SERIF}`;
  spacing(ctx, 1.5);
  const lw = ctx.measureText(c.label).width;
  ctx.font = `500 ${25 * size}px ${SANS}`;
  spacing(ctx, 0.4);
  const sw = c.sub ? ctx.measureText(c.sub).width : 0;
  const wdt = h + 18 * size + Math.max(lw, sw) + 34 * size;
  const r = h / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, wdt, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(36,54,74,.94)");
  g.addColorStop(1, "rgba(17,26,37,.94)");
  ctx.fillStyle = g;
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  if (c.icon && hasIcon(c.icon)) {
    drawIcon(ctx, c.icon, x + r, y + r, ic, { shadow: true });
  }
  const tx = x + h + 14 * size;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `bold ${36 * size}px ${SERIF}`;
  spacing(ctx, 1.5);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText(c.label, tx, y + (c.sub ? 38 : 50) * size);
  if (c.sub) {
    ctx.font = `500 ${25 * size}px ${SANS}`;
    spacing(ctx, 0.4);
    ctx.fillStyle = "#cfc29f";
    ctx.fillText(c.sub, tx, y + 65 * size);
  }
  ctx.restore();
  return h;
}

/** A gold ring that pulses around a point on the map (to point at the city a caption names). */
export function pulseRing(ctx, x, y, r, alpha, t) {
  if (alpha <= 0) {
    return;
  }
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const p = ((t * 0.9 + i * 0.5) % 1);
    ctx.globalAlpha = alpha * (1 - p) * 0.85;
    ctx.beginPath();
    ctx.arc(x, y, r * (0.75 + 0.6 * p), 0, Math.PI * 2);
    ctx.lineWidth = 5 * (1 - p) + 1.5;
    ctx.strokeStyle = GOLD_HI;
    ctx.shadowColor = "rgba(255,210,120,.9)";
    ctx.shadowBlur = 18;
    ctx.stroke();
  }
  ctx.restore();
}

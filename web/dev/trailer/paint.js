// Paint helpers for the trailer's overlays, in output pixels: fonts and colours, letter spacing,
// frame treatments (vignette, darken, a shade behind captions), the emblem, an ornamental rule and
// gold or plain text.
import { drawMapleLeaf } from "../../js/ui/emblem.js";

export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = '-apple-system, "Helvetica Neue", "Segoe UI", system-ui, sans-serif';
export const GOLD = "#c9a45c", GOLD_HI = "#ecd08e", INK = "#efe4c6", INK_DIM = "#b9ab88";

/** A drop shadow in logical px (shadowBlur and the offset ignore the context's scale, so they
 *  are multiplied by it here; setShadow(ctx, "transparent", 0) switches it off). */
export function setShadow(ctx, color, blur, dy = 0) {
  const k = ctx.getTransform().a;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetY = dy * k;
}

export function spacing(ctx, px) {
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = `${px}px`;
  }
}

export function vignette(ctx, W, H, k = 0.55) {
  if (k <= 0) {
    return;
  }
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, "rgba(4,8,14,0)");
  g.addColorStop(1, `rgba(4,8,14,${k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function darken(ctx, W, H, a) {
  if (a <= 0) {
    return;
  }
  ctx.fillStyle = `rgba(5,9,15,${a})`;
  ctx.fillRect(0, 0, W, H);
}

/** A horizontal band of shade behind captions: transparent at the top edge, `a` at the bottom. */
export function bottomShade(ctx, W, H, h, a) {
  const g = ctx.createLinearGradient(0, H - h, 0, H);
  g.addColorStop(0, "rgba(5,9,15,0)");
  g.addColorStop(0.55, `rgba(5,9,15,${a * 0.75})`);
  g.addColorStop(1, `rgba(5,9,15,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, H - h, W, h);
}

// The app's emblem (as on its share images): a maple leaf on a red disc in a gold ring.
export function emblem(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.fillStyle = "#120d06"; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(x, y - r, x, y + r);
  g.addColorStop(0, "#f1d690"); g.addColorStop(1, "#9c7633");
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, Math.PI * 2); ctx.fillStyle = "#a5262c"; ctx.fill();
  drawMapleLeaf(ctx, x, y, r * 1.2, "#f8f0d8");
}

// An ornamental rule: line – diamond – line.
export function ornament(ctx, cx, y, half, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
  g.addColorStop(0, "rgba(201,164,92,0)");
  g.addColorStop(0.5, "rgba(236,208,142,1)");
  g.addColorStop(1, "rgba(201,164,92,0)");
  ctx.fillStyle = g;
  ctx.fillRect(cx - half, y - 1, half - 18, 2);
  ctx.fillRect(cx + 18, y - 1, half - 18, 2);
  ctx.beginPath();
  ctx.moveTo(cx, y - 7); ctx.lineTo(cx + 9, y); ctx.lineTo(cx, y + 7); ctx.lineTo(cx - 9,
      y); ctx.closePath();
  ctx.fillStyle = GOLD_HI;
  ctx.fill();
  ctx.restore();
}

/** Gold, engraved serif text (centred at x). */
export function goldText(ctx, text, x, y, px, { track = 0.12, align = "center",
    weight = "bold" } = {}) {
  ctx.save();
  ctx.font = `${weight} ${px}px ${SERIF}`;
  spacing(ctx, px * track);
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  // drop shadow
  ctx.fillStyle = "rgba(0,0,0,.75)";
  setShadow(ctx, "rgba(0,0,0,.8)", px * 0.25);
  ctx.fillText(text, x, y + px * 0.04);
  setShadow(ctx, "transparent", 0);
  const g = ctx.createLinearGradient(0, y - px * 0.8, 0, y + px * 0.1);
  g.addColorStop(0, "#fff0c4");
  g.addColorStop(0.45, "#ecd08e");
  g.addColorStop(0.55, "#c9a45c");
  g.addColorStop(1, "#8f6a2c");
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.lineWidth = Math.max(1, px / 60);
  ctx.strokeStyle = "rgba(60,40,10,.55)";
  ctx.strokeText(text, x, y);
  ctx.restore();
}

export function plainText(ctx, text, x, y, font, color, { align = "center", track = 0,
    shadow = true } = {}) {
  ctx.save();
  ctx.font = font;
  spacing(ctx, track);
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (shadow) {
    setShadow(ctx, "rgba(0,0,0,.85)", 10, 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}


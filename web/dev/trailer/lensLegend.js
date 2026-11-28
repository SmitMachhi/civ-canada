// The trailer's lens legend, top-right: the lens name, its unit and colour ramp with end values.
import { drawIcon, hasIcon } from "../../js/icons.js";
import { smooth } from "./ease.js";
import { GOLD, GOLD_HI, INK, INK_DIM, SANS, SERIF, setShadow, spacing } from "./paint.js";

function legendBox(ctx, x, y, wdt, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, wdt, h, 14);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(36,54,74,.95)");
  g.addColorStop(1, "rgba(15,23,33,.95)");
  ctx.fillStyle = g;
  setShadow(ctx, "rgba(0,0,0,.6)", 24);
  ctx.fill();
  setShadow(ctx, "transparent", 0);
  ctx.lineWidth = 2;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
}

// One lens's name, unit and end values (`a` its opacity, `dy` how far it has slid).
function legendText(ctx, L, a, dy, g) {
  if (a <= 0) {
    return;
  }
  const { alpha, x, y, wdt, rx, ry, rw, rh } = g;
  ctx.globalAlpha = alpha * a;
  if (L.icon && hasIcon(L.icon)) {
    drawIcon(ctx, L.icon, x + 58, y + 58 + dy, 66, { shadow: true });
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `bold 46px ${SERIF}`;
  spacing(ctx, 3);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText(L.name.toUpperCase(), x + 110, y + 62 + dy, wdt - 140);
  ctx.font = `500 23px ${SANS}`;
  spacing(ctx, 0.3);
  ctx.fillStyle = INK_DIM;
  ctx.fillText(L.unit, x + 112, y + 94 + dy, wdt - 140);
  ctx.font = `600 25px ${SANS}`;
  spacing(ctx, 0);
  ctx.fillStyle = INK;
  ctx.fillText(L.lo, rx, ry + rh + 34 + dy * 0.4);
  ctx.textAlign = "right";
  ctx.fillText(L.hi, rx + rw, ry + rh + 34 + dy * 0.4);
}

/**
 * The lens legend, top-right: name + unit + a colour ramp with its end values. During a change from
 * A to B (k 0..1) the box stays put, the ramp crossfades and the text never overlaps: A's text
 * slides up and out over the first half, B's rises in over the second.
 */
export function lensLegend(ctx, W, H, A, alpha, B = null, k = 0) {
  if (alpha <= 0) {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  const wdt = 620, x = W - wdt - 80, y = 70, h = 196;
  legendBox(ctx, x, y, wdt, h);
  ctx.save();
  ctx.clip();
  const rx = x + 34, ry = y + 118, rw = wdt - 68, rh = 22;
  ctx.fillStyle = "rgba(0,0,0,.7)";
  ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
  const ramp = (L, a) => {
    if (a <= 0) {
      return;
    }
    const rg = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    L.ramp.forEach((c, i) => rg.addColorStop(i / (L.ramp.length - 1), c));
    ctx.globalAlpha = alpha * a;
    ctx.fillStyle = rg;
    ctx.fillRect(rx, ry, rw, rh);
  };
  ramp(A, 1);
  if (B) {
    ramp(B, smooth(k));
  }
  const g = { alpha, x, y, wdt, rx, ry, rw, rh };
  if (B && k > 0) {
    const out = smooth(k / 0.55), inn = smooth((k - 0.45) / 0.55);
    legendText(ctx, A, 1 - out, -28 * out, g);
    legendText(ctx, B, inn, 28 * (1 - inn), g);
  } else {
    legendText(ctx, A, 1, 0, g);
  }
  ctx.restore();
  ctx.restore();
}

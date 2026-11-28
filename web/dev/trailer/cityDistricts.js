// The trailer city screen's districts: each district's icon, name and line, fading in one by one.
import { drawIcon, hasIcon } from "../../js/icons.js";
import { smooth } from "./ease.js";
import { GOLD_HI, INK, INK_DIM, SANS, SERIF, spacing } from "./paint.js";

export function districts(ctx, P, px, cy, pw, tt) {
  cy += 54;
  ctx.font = `600 24px ${SANS}`;
  spacing(ctx, 4);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText("DISTRICTS", px, cy);
  cy += 26;
  P.districts.forEach((d, i) => {
    const a = smooth((tt - 1.2 - i * 0.25) / 0.3);
    if (a <= 0) {
      return;
    }
    ctx.save();
    ctx.globalAlpha *= a;
    const dy = cy + i * 84;
    if (d.icon && hasIcon(d.icon)) {
      drawIcon(ctx, d.icon, px + 32, dy + 34, 60, { shadow: true });
    }
    ctx.font = `bold 34px ${SERIF}`;
    spacing(ctx, 1);
    ctx.fillStyle = INK;
    ctx.fillText(d.name, px + 82, dy + 30);
    ctx.font = `500 23px ${SANS}`;
    spacing(ctx, 0.2);
    ctx.fillStyle = INK_DIM;
    ctx.fillText(d.line, px + 82, dy + 62, pw - 170);
    ctx.restore();
  });
}

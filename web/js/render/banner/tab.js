// The city-type tab: a small coloured ribbon above a banner plate, its text in capitals.
import { css, luminance, shade } from "../../color.js";
import { liftedText, roundRect, vGrad } from "./paint.js";
import { BRONZE, TAB_FONT, TAB_H } from "./style.js";

const tabWidths = new Map(); // label → measured text width (the font is fixed)
function tabTextWidth(ctx, label) {
  let w = tabWidths.get(label);
  if (w == null) {
    ctx.save();
    ctx.font = TAB_FONT;
    w = ctx.measureText(label.toUpperCase()).width + label.length * 0.5; // + the letter spacing
    ctx.restore();
    tabWidths.set(label, w);
  }
  return w;
}

/** The tab, centred on a plate W wide whose upper-left corner is (ox, oy). */
export function paintTab(ctx, ox, oy, W, badge) {
  const txt = badge.label.toUpperCase();
  const tw = Math.min(W - 16, Math.ceil(tabTextWidth(ctx, badge.label) + 12));
  const x = ox + (W - tw) / 2, y = oy - TAB_H + 1;
  const col = badge.rgb;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  roundRect(ctx, x, y, tw, TAB_H + 4, 3.5);
  ctx.fillStyle = vGrad(ctx, y, y + TAB_H + 4, BRONZE);
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x + 1.2, y + 1.2, tw - 2.4, TAB_H + 2, 2.6);
  const stops = [css(shade(col, 0.22)), css(col), css(shade(col, -0.35))];
  ctx.fillStyle = vGrad(ctx, y, y + TAB_H, stops);
  ctx.fill();
  ctx.save();
  roundRect(ctx, x + 1.2, y + 1.2, tw - 2.4, TAB_H - 1.2, 2.6);
  ctx.clip();
  ctx.font = TAB_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const dark = luminance(col) > 0.36;
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0.5px";
  }
  const ty = y + 1.2 + (TAB_H - 1.2) / 2 + 0.3;
  liftedText(ctx, txt, x + tw / 2, ty, dark ? "#17110a" : "#fff8e6", dark);
  ctx.restore();
}

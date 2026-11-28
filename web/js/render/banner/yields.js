// The lower banner tier: the city's yield row in a dark well, tucked under the plate.
import { drawIcon } from "../../icons.js";
import { bevelFrame, liftedText, roundRect } from "./paint.js";

/** A small diamond between two yield entries. */
function separator(ctx, dx, cy) {
  ctx.beginPath();
  ctx.moveTo(dx, cy - 1.8);
  ctx.lineTo(dx + 1.8, cy);
  ctx.lineTo(dx, cy + 1.8);
  ctx.lineTo(dx - 1.8, cy);
  ctx.closePath();
  ctx.fillStyle = "rgba(201,164,92,0.55)";
  ctx.fill();
}

/** The yield tier under a plate W wide at (ox, oy), NH high; tierH = the tier's height. */
export function paintYieldTier(ctx, ox, oy, W, NH, tierH, m, L, metal) {
  const tw = Math.min(W - 10, m.tierW), tx = ox + (W - tw) / 2, ty = oy + NH - 4;
  const [ix, iy, iw, ih] = bevelFrame(ctx, tx, ty, tw, tierH + 2, 4, [metal[1], metal[2], metal[2]],
    ["#0c1118", "#121a24"]);
  ctx.save();
  roundRect(ctx, ix, iy, iw, ih, 3);
  ctx.clip();
  ctx.font = L.yieldFont;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const cy = iy + 2 + (ih - 2) / 2; // the top 2px sit under the plate
  let yx = tx + (tw - m.yieldsW) / 2;
  m.parts.forEach((p, i) => {
    if (i) {
      separator(ctx, yx - L.yieldGap / 2, cy);
    }
    const icx = yx + L.yieldIcon / 2;
    if (!drawIcon(ctx, p.yd.icon || `y-${p.yd.key}`, icx, cy, L.yieldIcon,
      { medallion: false, color: p.yd.color, shadow: false })) {
      ctx.fillStyle = p.yd.color;
      ctx.beginPath();
      ctx.arc(icx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    liftedText(ctx, p.t, yx + L.yieldIcon + 2, cy + 0.5, "#ece2c8", false);
    if (p.est) {
      const em = L.yieldIcon * 0.8;
      drawIcon(ctx, "estimate", yx + L.yieldIcon + 2 + p.w - em / 2, cy, em,
        { medallion: false, color: "#b9a6e8", shadow: false });
    }
    yx += L.yieldIcon + 2 + p.w + L.yieldGap;
  });
  ctx.restore();
}

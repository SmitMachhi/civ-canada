// One city banner: the plate (province-coloured cap with population and growth, the name in small
// caps, the specialty medallion), its shadow, pointer, yield tier and city-type tab.
import { css, luminance, shade } from "../../color.js";
import { drawIcon } from "../../icons.js";
import { bevelFrame, growthMark, liftedText, roundRect, star, vGrad } from "./paint.js";
import { BRONZE, GOLD, INK, POINTER } from "./style.js";
import { paintTab } from "./tab.js";
import { paintYieldTier } from "./yields.js";

/** Soft drop shadow for both tiers, and the gold glow of the selected banner. */
function plateShadow(ctx, ox, oy, W, NH, tierH, m, selected) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "rgba(0,0,0,0.9)";
  roundRect(ctx, ox, oy, W, NH, 5);
  ctx.fill();
  if (tierH) {
    const tw = Math.min(W - 10, m.tierW), tx = ox + (W - tw) / 2;
    roundRect(ctx, tx, oy + NH - 4, tw, tierH + 2, 4);
    ctx.fill();
  }
  ctx.restore();
  if (selected) {
    ctx.save();
    ctx.shadowColor = "rgba(255,214,110,0.95)";
    ctx.shadowBlur = 7;
    ctx.strokeStyle = "rgba(255,226,140,0.9)";
    ctx.lineWidth = 2;
    roundRect(ctx, ox - 1, oy - 1, W + 2, NH + 2, 6);
    ctx.stroke();
    ctx.restore();
  }
}

/** The pointer down to the city, centred on pcx under the bottom edge. */
function pointer(ctx, pcx, bottom, metal) {
  ctx.beginPath();
  ctx.moveTo(pcx - 4.5, bottom - 1);
  ctx.lineTo(pcx + 4.5, bottom - 1);
  ctx.lineTo(pcx, bottom + POINTER);
  ctx.closePath();
  ctx.fillStyle = vGrad(ctx, bottom - 1, bottom + POINTER, [metal[1], metal[2]]);
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** The province-coloured cap with a chevron edge pointing at the name, and its gloss. */
function paintCap(ctx, [ix, iy, , ih], cx1, chev, capW, col) {
  const capPath = () => {
    ctx.beginPath();
    ctx.moveTo(ix - 1, iy - 1);
    ctx.lineTo(cx1 - chev, iy - 1);
    ctx.lineTo(cx1, iy + ih / 2);
    ctx.lineTo(cx1 - chev, iy + ih + 1);
    ctx.lineTo(ix - 1, iy + ih + 1);
    ctx.closePath();
  };
  capPath();
  const stops = [css(shade(col, 0.3)), css(col), css(shade(col, -0.32))];
  ctx.fillStyle = vGrad(ctx, iy, iy + ih, stops);
  ctx.fill();
  // gloss on the cap's upper half
  ctx.save();
  capPath();
  ctx.clip();
  const gloss = ["rgba(255,255,255,0.28)", "rgba(255,255,255,0.04)"];
  ctx.fillStyle = vGrad(ctx, iy, iy + ih * 0.5, gloss);
  ctx.fillRect(ix, iy, capW, ih * 0.5);
  ctx.restore();
  // chevron edge: a dark seam with a lit lip
  const edges = [[1.6, "rgba(0,0,0,0.6)", 0.8], [0.8, "rgba(255,255,255,0.35)", -0.9]];
  for (const [lw, stroke, dx] of edges) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.moveTo(cx1 - chev + dx, iy - 1);
    ctx.lineTo(cx1 + dx, iy + ih / 2);
    ctx.lineTo(cx1 - chev + dx, iy + ih + 1);
    ctx.stroke();
  }
}

/** The name in small caps from tx (after the capital's star), on the line ty. */
function paintName(ctx, m, L, tx, ty, selected) {
  if (m.capital) {
    const sr = L.star / 2, scx = tx + sr, scy = ty - 0.5;
    star(ctx, scx, scy + 0.8, sr);
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fill();
    star(ctx, scx, scy, sr);
    ctx.fillStyle = vGrad(ctx, scy - sr, scy + sr, ["#fff3b8", "#e6b23c", "#a8761c"]);
    ctx.fill();
    tx += L.star + 3;
  }
  // small caps share one baseline: put it half a cap height (~0.7 em) below the optical centre
  const nameCol = selected ? "#ffeaa6" : "#f4e8c8";
  const base = ty + L.bigPx * 0.35;
  ctx.textBaseline = "alphabetic";
  for (const r of m.runs) {
    ctx.font = r.big ? L.big : L.small;
    liftedText(ctx, r.t, tx, base, nameCol, false);
    tx += r.w;
  }
}

/** Inside the plate's well: cap, population and growth mark, name, and the growth in words. */
function plateFace(ctx, inner, ox, oy, W, m, L, col, selected, showYields) {
  const NH = L.h;
  const cx1 = ox + m.capW;
  const chev = Math.min(5, NH * 0.24);
  paintCap(ctx, inner, cx1, chev, m.capW, col);
  // population, and the growth chevron beside it
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = L.pop;
  const darkText = luminance(col) > 0.36;
  const capMid = ox + (m.capW - chev * 0.5) / 2 + 0.5;
  const px0 = Math.round(capMid - (m.popW + m.chevW) / 2);
  liftedText(ctx, m.pop, px0, oy + NH / 2 + 0.5, darkText ? "#17110a" : "#fffaf0", darkText);
  if (m.growth != null) {
    growthMark(ctx, px0 + m.popW + 3 + L.chev / 2, oy + NH / 2, L.chev, m.growth);
  }
  // name in small caps, centred between the cap and the specialty medallion
  const nx0 = cx1 + 6, nx1 = ox + W - 4 - m.specW;
  const ty = oy + NH / 2 + 0.5;
  ctx.textAlign = "left";
  paintName(ctx, m, L, (nx0 + nx1) / 2 - m.nameW / 2, ty, selected);
  // zoomed in the plate is as wide as the yield row: spell the growth out where there is room
  // beside the name
  if (showYields && m.growthTxt && (nx1 - nx0 - m.nameW) / 2 > m.growthW + 10) {
    ctx.font = L.yieldFont;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    liftedText(ctx, m.growthTxt, nx1 - 3, ty, m.growth >= 0 ? "#9be88f" : "#ff9a8a", false);
  }
}

/**
 * Paint one banner with its upper-left plate corner at (ox, oy). W = plate width.
 * flags: {selected, showYields, ptr (pointer x in the plate, null = centred), badge}.
 */
export function paintBanner(ctx, ox, oy, W, m, L, col, flags) {
  const { selected, showYields, ptr = null, badge = null } = flags;
  const NH = L.h;
  if (badge) {
    paintTab(ctx, ox, oy, W, badge); // first: the plate covers its foot
  }
  const metal = selected ? GOLD : BRONZE;
  const tierH = showYields && m.parts.length ? L.yieldH : 0;
  const bottom = oy + NH + (tierH ? tierH - 2 : 0);
  plateShadow(ctx, ox, oy, W, NH, tierH, m, selected);
  pointer(ctx, ox + (ptr == null ? W / 2 : ptr), bottom, metal);
  if (tierH) {
    paintYieldTier(ctx, ox, oy, W, NH, tierH, m, L, metal);
  }
  // upper tier: the plate
  const inner = bevelFrame(ctx, ox, oy, W, NH, 5, metal, ["#2b3849", "#18212d", "#0e141b"]);
  ctx.save();
  roundRect(ctx, inner[0], inner[1], inner[2], inner[3], inner[4]);
  ctx.clip();
  plateFace(ctx, inner, ox, oy, W, m, L, col, selected, showYields);
  ctx.restore();
  // most specialised industry, as a medallion set into the right end of the plate
  if (m.spec) {
    drawIcon(ctx, m.spec.icon, ox + W - 2.5 - L.spec / 2, oy + NH / 2, L.spec, { bg: m.spec.bg });
  }
}

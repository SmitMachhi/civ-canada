// The City View's small map labels (screen space): the tile-yield pill under a footprint hex
// ([people 12K ~ | land 41%], ~ = the estimate mark) and a resource site's name label.
import { drawIcon, hasIcon } from "../../icons.js";
import { compact } from "./fmt.js";
import { css } from "../../color.js";
import { LAND } from "./model.js";
import { SANS, SERIF, roundRect } from "./mapShapes.js";

/** Land-use group key → its colour on the dark pill (the cover colour, lifted a little). */
export function landColors(app) {
  const out = {};
  for (const g of LAND) {
    const rgb = app.w.coverRGB?.[g.cover];
    // Lifted a little so the glyph reads on the dark pill.
    out[g.key] = rgb ? css(rgb.map((v) => Math.min(255, v * 0.55 + 255 * 0.45))) : "#d8cfb4";
  }
  return out;
}

// The residents figure and, after it, the estimate mark (the method is in the map key's mark).
function residentsPart(ctx, t, ic) {
  const txt = t.residents != null ? compact(t.residents) : "–";
  const tw = ctx.measureText(txt).width;
  const em = t.residents != null ? Math.round(ic * 0.8) : 0;
  return { txt, tw, em, w: tw + (em ? em + 1 : 0) };
}

// The land-use part of the pill: its icon, plus the share text when there is one.
function landWidth(ctx, t, ic, landTxt) {
  if (!t.land) {
    return 0;
  }
  if (!landTxt) {
    return ic;
  }
  return ic + 2 + ctx.measureText(landTxt).width;
}

export function pillWidth(ctx, t, full) {
  const h = full ? 16 : 13;
  ctx.font = `600 ${full ? 10 : 9}px ${SANS}`;
  const landTxt = t.land && full ? `${Math.round(t.land.share * 100)}%` : "";
  const ic = h - 4;
  const res = residentsPart(ctx, t, ic);
  const wRes = ic + 2 + res.w;
  const wLand = landWidth(ctx, t, ic, landTxt);
  return 8 + wRes + (t.land ? 6 : 0) + wLand;
}

function pillLand(ctx, t, px, sy, ic, landTxt, colors) {
  const rgb = colors[t.land.key];
  if (t.land.icon && hasIcon(t.land.icon)) {
    const o = { medallion: false, color: rgb, shadow: false };
    drawIcon(ctx, t.land.icon, px + ic / 2, sy, ic, o);
  } else {
    ctx.beginPath();
    ctx.arc(px + ic / 2, sy, ic * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = rgb;
    ctx.fill();
  }
  if (landTxt) {
    ctx.fillStyle = rgb;
    ctx.fillText(landTxt, px + ic + 2, sy + 0.5);
  }
}

export function pill(ctx, sx, sy, t, full, colors) {
  const h = full ? 16 : 13;
  const fs = full ? 10 : 9;
  ctx.font = `600 ${fs}px ${SANS}`;
  const landTxt = t.land && full ? `${Math.round(t.land.share * 100)}%` : "";
  const ic = h - 4;
  const res = residentsPart(ctx, t, ic);
  const wRes = ic + 2 + res.w;
  const wLand = landWidth(ctx, t, ic, landTxt);
  const gap = t.land ? 6 : 0;
  const W = 8 + wRes + gap + wLand;
  const x = sx - W / 2, y = sy - h / 2;
  roundRect(ctx, x, y, W, h, h / 2);
  ctx.fillStyle = "rgba(8,12,18,.86)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(201,164,92,.55)";
  ctx.stroke();
  let px = x + 4;
  drawIcon(ctx, "pop", px + ic / 2, sy, ic, { medallion: false, color: "#dfe8f2", shadow: false });
  px += ic + 2;
  ctx.fillStyle = "#f3e6c4";
  ctx.textAlign = "left";
  ctx.fillText(res.txt, px, sy + 0.5);
  if (res.em) {
    const o = { medallion: false, color: "#b9a6e8", shadow: false };
    drawIcon(ctx, "estimate", px + res.tw + 1 + res.em / 2, sy, res.em, o);
  }
  px += wRes - ic - 2 + gap;
  if (t.land) {
    pillLand(ctx, t, px, sy, ic, landTxt, colors);
  }
}

export function siteLabelWidth(ctx, name, val, more) {
  ctx.font = `bold 11px ${SERIF}`;
  const nw = ctx.measureText(name).width;
  ctx.font = `600 10px ${SANS}`;
  const vw = val ? ctx.measureText(val).width + 6 : 0;
  const mw = more ? ctx.measureText(more).width + 2 : 0;
  return 14 + nw + vw + mw + 8;
}

export function siteLabel(ctx, sx, sy, name, val, more, color, focused) {
  ctx.font = `bold 11px ${SERIF}`;
  const nw = ctx.measureText(name).width;
  ctx.font = `600 10px ${SANS}`;
  const vw = val ? ctx.measureText(val).width + 6 : 0;
  const mw = more ? ctx.measureText(more).width + 2 : 0;
  const W = 14 + nw + vw + mw + 8, h = 17;
  const x = sx - W / 2, y = sy - h / 2;
  roundRect(ctx, x, y, W, h, 3);
  ctx.fillStyle = focused ? "rgba(60,44,14,.95)" : "rgba(10,14,20,.9)";
  ctx.fill();
  ctx.lineWidth = focused ? 1.6 : 1;
  ctx.strokeStyle = focused ? "#ffe9a8" : "rgba(201,164,92,.75)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 8, sy, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(0,0,0,.6)";
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = `bold 11px ${SERIF}`;
  ctx.fillStyle = "#f6dc96";
  ctx.fillText(name, x + 14, sy + 0.5);
  ctx.font = `600 10px ${SANS}`;
  if (val) {
    ctx.fillStyle = "#e9dfc6";
    ctx.fillText(val, x + 14 + nw + 6, sy + 0.5);
  }
  if (more) {
    ctx.fillStyle = "#b9ab88";
    ctx.fillText(more, x + 14 + nw + vw + 2, sy + 0.5);
  }
}

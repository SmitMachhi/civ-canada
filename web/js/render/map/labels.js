// The big province names on the static map (screen space), placed biggest first without overlaps.
import { smoothstep } from "../../color.js";
import { LABEL_FONT, LABEL_SPACING } from "../../world.js";

export function provinceLabelAlpha(lbl, Rpx, s) {
  const px = lbl.size * s;
  return smoothstep(8, 13, px) * (1 - smoothstep(13, 22, Rpx));
}

// Cells per province (for sizing the abbreviation labels of small ones). Cached on w.
function provinceCells(w) {
  if (!w._provinceCells) {
    const n = new Int32Array(w.raw.provinces.length);
    for (const o of w.raw.owner) {
      if (o >= 0) {
        n[o]++;
      }
    }
    w._provinceCells = n;
  }
  return w._provinceCells;
}

export function drawProvinceLabels(ctx, vp, w, Rpx) {
  const { s } = vp;
  const cells = provinceCells(w);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  // Biggest labels first; a label that would collide with one already placed is dropped.
  const order = [...w.provinceLabels].sort((a, b) => b.size - a.size);
  const placed = [];
  for (const lbl of order) {
    let a = provinceLabelAlpha(lbl, Rpx, s);
    if (a < 0.02) {
      continue;
    }
    let px = Math.min(lbl.size * s, 110);
    const abbr = lbl.abbr; // the province's PREABBR (N.L., P.E.I.), set by world.js
    if (abbr) {
      // Small provinces (P.E.I., N.S., N.B.): a modest abbreviation that must fit on screen.
      const extent = Math.sqrt(cells[lbl.province] || 1) * Rpx * 1.6;
      px = Math.min(px, 15, extent * 0.42);
      if (px < 9) {
        continue;
      }
      a = Math.min(a, smoothstep(9, 11, px));
    }
    const sx = (lbl.x - vp.x0) * s, sy = (lbl.y - vp.y0) * s;
    if (sx < -600 || sy < -200 || sx > vp.cssW + 600 || sy > vp.cssH + 200) {
      continue;
    }
    // Axis-aligned box of the rotated text (approximate width from the em estimate).
    const tw = px * (lbl.text.length * 0.78 + LABEL_SPACING * (lbl.text.length - 1)), th = px * 0.8;
    const c = Math.abs(Math.cos(lbl.angle)), sn = Math.abs(Math.sin(lbl.angle));
    const bw = (tw * c + th * sn) / 2, bh = (tw * sn + th * c) / 2;
    const box = [sx - bw, sy - bh, sx + bw, sy + bh];
    if (placed.some((p) => box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3])) {
      continue;
    }
    placed.push(box);
    drawLabel(ctx, lbl, sx, sy, px, a, abbr);
  }
}

function drawLabel(ctx, lbl, sx, sy, px, a, abbr) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(lbl.angle);
  ctx.font = `${abbr ? "bold " : ""}${px.toFixed(1)}px ${LABEL_FONT}`;
  ctx.lineWidth = Math.max(abbr ? 2.5 : 1.5, px * 0.07);
  ctx.strokeStyle = `rgba(25,18,10,${(abbr ? 0.6 : 0.45) * a})`;
  ctx.fillStyle = `rgba(255,246,222,${(abbr ? 0.8 : 0.72) * a})`;
  const gap = px * (abbr ? 0.12 : LABEL_SPACING);
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = `${gap.toFixed(1)}px`;
    // letterSpacing also adds space after the last glyph; shift by half of it to stay centred.
    ctx.strokeText(lbl.text, gap / 2, 0);
    ctx.fillText(lbl.text, gap / 2, 0);
    ctx.letterSpacing = "0px";
  } else {
    const widths = [...lbl.text].map((ch) => ctx.measureText(ch).width);
    let x = -(widths.reduce((p, q) => p + q, 0) + gap * (widths.length - 1)) / 2;
    ctx.textAlign = "left";
    [...lbl.text].forEach((ch, k) => {
      ctx.strokeText(ch, x, 0);
      ctx.fillText(ch, x, 0);
      x += widths[k] + gap;
    });
    ctx.textAlign = "center";
  }
  ctx.restore();
}

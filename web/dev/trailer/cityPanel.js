// The trailer's city screen: a right-hand panel in the style of the app's City View dock.
import { drawIcon, hasIcon } from "../../js/icons.js";
import { drawCitizen } from "../../js/render/art/people.js";
import { easeOut, smooth } from "./ease.js";
import { GOLD, GOLD_HI, INK, INK_DIM, SANS, SERIF, goldText, spacing } from "./paint.js";

const rule = (ctx, px, cy, pw) => {
  ctx.fillStyle = "rgba(201,164,92,.5)";
  ctx.fillRect(px, cy, pw - 88, 1.5);
};

function frame(ctx, x, y, pw, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, pw, h, 16);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(30,46,64,.96)");
  g.addColorStop(1, "rgba(12,19,28,.96)");
  ctx.fillStyle = g;
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 30;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
}

function badge(ctx, b, x, pw, cy) {
  ctx.font = `bold 26px ${SANS}`;
  spacing(ctx, 1.5);
  const bw = ctx.measureText(b.label.toUpperCase()).width + 74;
  const bx = x + pw - 44 - bw, by = cy - 46;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 50, 25);
  ctx.fillStyle = b.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,240,200,.7)";
  ctx.stroke();
  if (b.icon && hasIcon(b.icon)) drawIcon(ctx, b.icon, bx + 26, by + 25, 40, { shadow: false });
  ctx.fillStyle = "#fffaf0";
  ctx.fillText(b.label.toUpperCase(), bx + 52, by + 35);
}

// The name, the city-type badge, the full name and the stats row; returns the y under them.
function head(ctx, P, x, px, cy, pw) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  goldText(ctx, P.name.toUpperCase(), px, cy, 64, { align: "left", track: 0.08 });
  if (P.badge) badge(ctx, P.badge, x, pw, cy);
  cy += 40;
  ctx.font = `500 22px ${SANS}`;
  spacing(ctx, 0.3);
  ctx.fillStyle = INK_DIM;
  ctx.fillText(P.full, px, cy, pw - 88);
  // stats row
  cy += 30;
  rule(ctx, px, cy, pw);
  cy += 66;
  const colW = (pw - 88) / P.stats.length;
  P.stats.forEach(([val, lab], i) => {
    const sx = px + i * colW;
    ctx.font = `bold 46px ${SERIF}`;
    spacing(ctx, 0.5);
    ctx.fillStyle = INK;
    ctx.fillText(val, sx, cy);
    ctx.font = `500 21px ${SANS}`;
    spacing(ctx, 1.2);
    ctx.fillStyle = INK_DIM;
    ctx.fillText(lab.toUpperCase(), sx, cy + 32);
  });
  cy += 74;
  rule(ctx, px, cy, pw);
  return cy;
}

function figure(ctx, kind, row, i, fx, fy, fig, a) {
  const hi = kind === row.hi;
  ctx.save();
  ctx.globalAlpha *= a * (hi || !row.hi ? 1 : 0.4);
  if (hi) {
    const gl = ctx.createRadialGradient(fx, fy, 0, fx, fy, fig * 0.95);
    gl.addColorStop(0, "rgba(255,214,120,.85)");
    gl.addColorStop(0.55, "rgba(236,180,80,.45)");
    gl.addColorStop(1, "rgba(236,180,80,0)");
    ctx.fillStyle = gl;
    ctx.fillRect(fx - fig, fy - fig, fig * 2, fig * 2);
  }
  drawCitizen(ctx, kind, fx, fy - (1 - a) * 8, fig * 1.55, { variant: i, dim: !hi && !!row.hi });
  ctx.restore();
}

function citizenRow(ctx, row, ri, px, pw, cy, gap, fig, tt) {
  const ly = cy + 40 + ri * 112;
  ctx.font = `bold 28px ${SERIF}`;
  spacing(ctx, 1);
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.fillText(row.label, px, ly);
  if (row.ratio) {
    ctx.font = `bold 34px ${SERIF}`;
    ctx.textAlign = "right";
    ctx.fillStyle = GOLD_HI;
    ctx.fillText(row.ratio, px + pw - 88, ly + 2);
    ctx.textAlign = "left";
  }
  const fy = ly + 44;
  row.figs.forEach((kind, i) => {
    // figures pop in one by one
    const a = smooth((tt - 0.35 - ri * 0.25 - i * 0.03) / 0.18);
    if (a <= 0) return;
    figure(ctx, kind, row, i, px + i * gap + gap / 2, fy, fig, a);
  });
}

// Citizens rows: one row of figures per place, the highlighted kind glowing and the rest faded
// back, with the exact ratio written beside each row's name (the figures are rounded to 20).
function citizens(ctx, P, px, cy, pw, tt) {
  cy += 52;
  ctx.font = `600 24px ${SANS}`;
  spacing(ctx, 4);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText("CITIZENS · WORKFORCE", px, cy);
  if (P.highlight) {
    cy += 42;
    ctx.font = `600 30px ${SANS}`;
    spacing(ctx, 0);
    ctx.fillStyle = INK;
    ctx.fillText(P.highlight, px, cy, pw - 88);
  }
  cy += 14;
  const n = Math.max(...P.rows.map((r) => r.figs.length));
  const gap = (pw - 88) / n, fig = Math.min(40, gap * 1.05);
  P.rows.forEach((row, ri) => citizenRow(ctx, row, ri, px, pw, cy, gap, fig, tt));
  cy += 40 + P.rows.length * 112 - 26;
  rule(ctx, px, cy, pw);
  return cy;
}

function districts(ctx, P, px, cy, pw, tt) {
  cy += 54;
  ctx.font = `600 24px ${SANS}`;
  spacing(ctx, 4);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText("DISTRICTS", px, cy);
  cy += 26;
  P.districts.forEach((d, i) => {
    const a = smooth((tt - 1.2 - i * 0.25) / 0.3);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    const dy = cy + i * 84;
    if (d.icon && hasIcon(d.icon)) drawIcon(ctx, d.icon, px + 32, dy + 34, 60, { shadow: true });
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

/**
 * The city "screen": a right-hand panel in the style of the app's City View dock.
 * P = {name, full, badge: {label, color, icon}, stats: [[value, label]], rows: [{label, figs:
 *      [kind…], hi: kind, ratio}], highlight (what the glowing figures are), districts: [{icon,
 *      name, line}], source}
 * slide: 0..1 (slides in from the right).
 */
export function cityPanel(ctx, W, H, P, alpha, slide, tt) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const pw = 820, x = W - pw - 56 + (1 - easeOut(slide)) * (pw + 80), y = 56, h = H - 112;
  frame(ctx, x, y, pw, h);
  ctx.save();
  ctx.clip();
  const px = x + 44;
  let cy = head(ctx, P, x, px, y + 92, pw);
  cy = citizens(ctx, P, px, cy, pw, tt);
  districts(ctx, P, px, cy, pw, tt);
  // source line
  ctx.font = `500 19px ${SANS}`;
  spacing(ctx, 0.5);
  ctx.fillStyle = "rgba(185,171,136,.85)";
  ctx.fillText(P.source, px, y + h - 30, pw - 88);
  ctx.restore();
  ctx.restore();
}

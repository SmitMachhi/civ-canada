// Hills: cover-tinted mounds lit from the upper left.
import { COVER } from "../../../terrain.js";
import { css, mix, shade } from "../../../color.js";
import { rng } from "../sprites.js";
import { COOL, TAU, WARM, softShadow } from "./paint.js";

/**
 * Hill colours from the cover colour: pulled toward olive (green covers) or frost-shattered grey
 * rock (barren) and darkened, so a hill never reads as pale snow; highlights stay below white.
 */
function hillPalette(cv, c) {
  const stony = cv === COVER.BARREN, shrubby = cv === COVER.SCRUB;
  const ice = cv === COVER.ICE;
  // Unknown / foreign land keeps its own (elevation-ramp) hue, only darkened.
  const pull = cv === COVER.NONE ? 0 : 0.38;
  const target = stony ? [128, 126, 120] : [100, 116, 54];
  const base = ice ? shade(c, -0.08) : shade(mix(c, target, pull), -0.1);
  return {
    hi: mix(shade(base, 0.24), WARM, 0.22), light: mix(shade(base, 0.12), WARM, 0.12), base,
    dark: mix(shade(base, -0.3), COOL, 0.14), deep: mix(shade(base, -0.5), COOL, 0.2),
    shrubby, stony, ice,
  };
}

/**
 * One hill (base centre at 0, 0): a main mound, sometimes a shoulder behind and a knoll in front.
 */
export function paintHill(g, upx, v, toneKey) {
  const [cvStr, ...rgb] = toneKey.split(".");
  const cv = +cvStr;
  const T = hillPalette(cv, rgb.map(Number));
  const r = rng(v * 613 + cv * 37 + 11);
  const px = 1 / upx;
  const mounds = [];
  if (v % 3 === 0) {
    mounds.push({ x: 0.3 + r() * 0.1, w: 0.3 + r() * 0.06, h: 0.16 + r() * 0.05, y: -0.04 });
  }
  mounds.push({ x: (r() - 0.5) * 0.08, w: 0.46 + r() * 0.1, h: 0.26 + r() * 0.08, y: 0 });
  if (v % 4 === 1) {
    mounds.push({ x: -0.36 - r() * 0.05, w: 0.24, h: 0.11 + r() * 0.04, y: 0.05 });
  }
  for (const m of mounds) {
    softShadow(g, m.x + m.w * 0.35, m.y + 0.02, m.w * 0.95, 0.11, 0.34);
  }
  for (const m of mounds) {
    paintMound(g, m, T, r, px, upx);
  }
}

function paintMound(g, { x, y, w, h }, T, r, px, upx) {
  const top = x - w * 0.12 + (r() - 0.5) * 0.08;
  const path = new Path2D();
  path.moveTo(x - w, y);
  path.bezierCurveTo(x - w * 0.62, y - h * 0.78, top - w * 0.28, y - h * 1.02, top, y - h);
  path.bezierCurveTo(top + w * 0.36, y - h * 0.98, x + w * 0.72, y - h * 0.45, x + w, y);
  path.quadraticCurveTo(x, y + h * 0.12, x - w, y);
  path.closePath();
  g.strokeStyle = css(T.deep, 0.6);
  g.lineWidth = px * 2;
  g.stroke(path);
  let gr = g.createLinearGradient(x - w, y - h, x + w * 0.6, y);
  gr.addColorStop(0, css(T.light));
  gr.addColorStop(0.45, css(T.base));
  gr.addColorStop(1, css(T.dark));
  g.fillStyle = gr;
  g.fill(path);
  g.save();
  g.clip(path);
  moundShading(g, x, y, w, h, top, T);
  // Surface: shrub dots on shrubland hills, boulders on barren ones, grass strokes on the others.
  if (upx * w > 20 && !T.ice) {
    if (T.shrubby) {
      moundDots(g, x, y, w, h, T, r, px, SHRUB_DOTS);
    } else if (T.stony) {
      moundDots(g, x, y, w, h, T, r, px, STONE_DOTS);
    } else {
      moundGrass(g, x, y, w, h, T, r, px);
    }
  }
  g.restore();
  // Sunlit crest.
  g.beginPath();
  g.moveTo(x - w * 0.82, y - h * 0.3);
  g.bezierCurveTo(
      x - w * 0.6, y - h * 0.78, top - w * 0.28, y - h * 1.0, top + w * 0.1, y - h * 0.99);
  g.strokeStyle = css(T.hi, 0.8);
  g.lineWidth = Math.max(px * 1.4, 0.014);
  g.stroke();
}

const moundProfile = (t) => Math.sin(Math.PI * (0.12 + t * 0.76));

function moundShading(g, x, y, w, h, top, T) {
  // Shadow side: right of a soft terminator through the summit.
  let gr = g.createLinearGradient(top + w * 0.05, 0, x + w * 0.85, 0);
  gr.addColorStop(0, css(T.dark, 0));
  gr.addColorStop(0.35, css(T.dark, 0.55));
  gr.addColorStop(1, css(T.deep, 0.75));
  g.fillStyle = gr;
  g.fillRect(x - w, y - h * 1.2, w * 2.2, h * 1.4);
  // Sunlit upper-left slope, and the foot darkening into the ground.
  gr = g.createRadialGradient(
      top - w * 0.25, y - h * 0.85, 0, top - w * 0.2, y - h * 0.7, w * 0.55);
  gr.addColorStop(0, css(T.hi, 0.7));
  gr.addColorStop(1, css(T.hi, 0));
  g.fillStyle = gr;
  g.fillRect(x - w, y - h * 1.2, w * 2.2, h * 1.4);
  gr = g.createLinearGradient(0, y - h * 0.35, 0, y);
  gr.addColorStop(0, css(T.deep, 0));
  gr.addColorStop(1, css(T.deep, 0.35));
  g.fillStyle = gr;
  g.fillRect(x - w, y - h * 0.35, w * 2.2, h * 0.5);
}

// Dot colours [main, alternate, highlight] for shrub crowns and for lichen-grey boulders.
const SHRUB_DOTS = ["#7a8352", "#5d6942", "rgba(205,212,160,.6)"];
const STONE_DOTS = ["#9a968c", "#77746c", "rgba(236,234,226,.6)"];

function moundDots(g, x, y, w, h, T, r, px, [main, alt, hi]) {
  for (let k = 0, n = 6 + Math.floor(r() * 6); k < n; k++) {
    const t = r(), gx = x - w * 0.8 + t * w * 1.6;
    const gy = y - h * (0.15 + r() * 0.7) * moundProfile(t);
    const br = Math.max(px * 1.3, 0.016 + r() * 0.012);
    g.fillStyle = css(T.deep, 0.5);
    g.beginPath();
    g.arc(gx + br * 0.5, gy + br * 0.35, br, 0, TAU);
    g.fill();
    g.fillStyle = k % 3 ? main : alt;
    g.beginPath();
    g.arc(gx, gy, br, 0, TAU);
    g.fill();
    if (br / px > 3) {
      g.fillStyle = hi;
      g.beginPath();
      g.arc(gx - br * 0.35, gy - br * 0.35, br * 0.35, 0, TAU);
      g.fill();
    }
  }
}

function moundGrass(g, x, y, w, h, T, r, px) {
  g.lineWidth = Math.max(px, 0.01);
  for (let k = 0; k < 16; k++) {
    const t = r(), gx = x - w * 0.8 + t * w * 1.6;
    const gy = y - h * (0.1 + r() * 0.75) * moundProfile(t);
    g.strokeStyle = k % 2 ? css(T.hi, 0.5) : css(T.deep, 0.35);
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(gx - 0.008, gy - 0.035);
    g.stroke();
  }
}

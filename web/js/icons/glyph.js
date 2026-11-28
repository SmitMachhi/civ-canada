// Painting an icon's bare glyph on canvas: compiled paths, a top-lit gradient, a drop shadow
// and engraved details.
import { parseColor, rgba, shade } from './colors.js';
import { RAW, TONE_ALPHA, ordered } from './registry.js';

const compiledCache = new Map();

function compiled(key) {
  let c = compiledCache.get(key);
  if (!c) {
    c = ordered(RAW[key].paths).map((p) => ({ ...p, p2d: new Path2D(p.d) }));
    compiledCache.set(key, c);
  }
  return c;
}

/** Fill or stroke the glyph's tone and/or main paths in `fill` (null: their own colours). */
function glyphPass(c, paths, fill, mainFill, toneFill, { tone = true, main = true } = {}) {
  for (const p of paths) {
    if (p.detail || (p.tone && !tone) || (!p.tone && !main)) {
      continue;
    }
    c.globalAlpha = p.tone && fill === null ? TONE_ALPHA : 1;
    const style = fill ?? (p.tone ? toneFill : mainFill);
    if (p.stroke) {
      c.strokeStyle = style;
      c.lineWidth = p.width ?? 2;
      c.stroke(p.p2d);
    } else {
      c.fillStyle = p.fill && p.fill !== 'currentColor' ? p.fill : style;
      c.fill(p.p2d, 'evenodd');
    }
  }
  c.globalAlpha = 1;
}

// Engraved details (skipped when the glyph is too small to resolve them).
function engrave(c, paths, gs, g) {
  if (gs >= 10 && g.ink) {
    c.strokeStyle = g.ink;
    for (const p of paths) {
      if (!p.detail) {
        continue;
      }
      // never thinner than ~0.9 device px
      c.lineWidth = Math.max(p.width, 0.9 * 24 / Math.max(gs, 1));
      c.stroke(p.p2d);
    }
  }
}

/**
 * Paint the bare glyph of `key` in a gs x gs box centred at (x, y).
 * g: {color, ink, shadowColor, shadowOff (px), halo (px blur, 0 = none)}
 */
export function paintGlyph(c, key, x, y, gs, g) {
  const k = gs / 24;
  const paths = compiled(key);
  const rgb = parseColor(g.color);
  c.save();
  c.translate(x - gs / 2, y - gs / 2);
  c.scale(k, k);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const pass = (fill, opts) => glyphPass(c, paths, fill, mainFill, toneFill, opts);

  // Top-lit gradient on the glyph: a touch brighter at the top, a touch deeper at the foot.
  let mainFill = g.color, toneFill = g.color;
  if (rgb && gs >= 11 && !g.flat) {
    const lg = c.createLinearGradient(0, 1, 0, 23);
    lg.addColorStop(0, rgba(shade(rgb, 0.3)));
    lg.addColorStop(0.55, rgba(rgb));
    lg.addColorStop(1, rgba(shade(rgb, -0.16)));
    mainFill = toneFill = lg;
  }

  // Drop shadow: the main silhouette in an opaque dark tone, offset down-right (opaque so overlaps
  // don't stack).
  if (g.shadowColor && g.shadowOff > 0) {
    c.save();
    c.translate(g.shadowOff / k, g.shadowOff * 1.3 / k);
    pass(g.shadowColor, { tone: false });
    c.restore();
  }
  if (g.halo > 0) {
    c.shadowColor = 'rgba(0,0,0,0.85)';
    c.shadowBlur = g.halo;
  }
  pass(null);
  c.shadowColor = 'transparent';
  c.shadowBlur = 0;

  engrave(c, paths, gs, g);
  c.restore();
}

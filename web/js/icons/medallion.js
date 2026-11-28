// The icon medallion: a coloured face in a metal rim with the glyph on it, in a full and a small
// version.
import { DEFAULT_BG, DEFAULT_RING, GLYPH_DARK, GLYPH_LIGHT, TAU, luminance, parseColor, rgba,
    shade } from './colors.js';
import { paintGlyph } from './glyph.js';
import { RAW } from './registry.js';

/** Bevelled metal medallion with the glyph. Draws directly into c, centred at (x, y). */
function paintMedallion(c, key, x, y, size, o) {
  const r = size / 2;
  const bgRGB = parseColor(o.bg || RAW[key].bg || DEFAULT_BG) || parseColor(DEFAULT_BG);
  // Bright type colours are deepened so a cream glyph always reads; the highlight keeps the
  // original hue.
  const face = luminance(bgRGB) > 0.3 ? shade(bgRGB, -0.32) : bgRGB;
  const ring = parseColor(o.ring || DEFAULT_RING) || parseColor(DEFAULT_RING);
  if (size < 15) {
    paintSmallMedallion(c, key, x, y, size, bgRGB, face, ring, o);
    return;
  }
  const rimW = size * 0.105;
  const rf = medallionBase(c, x, y, size, ring, rimW);
  medallionFace(c, x, y, rf, bgRGB, face);
  const color = o.color || (luminance(face) > 0.36 ? GLYPH_DARK : GLYPH_LIGHT);
  const lightGlyph = luminance(color) > 0.3;
  // a slightly bigger glyph where the rim takes a bigger share
  const gs = size * (size < 20 ? 0.64 : 0.6);
  paintGlyph(c, key, x, y, gs, {
    color,
    ink: lightGlyph ? rgba(shade(face, -0.35), 0.8) : 'rgba(255,255,255,0.45)',
    shadowColor: size >= 12 ? rgba(shade(face, -0.7)) : null,
    shadowOff: Math.max(0.45, size * 0.03),
    halo: 0,
  });
  medallionSheen(c, x, y, r, rf, rimW, size);
  // value pips: up to 5 studs along the bottom of the rim, the first `pips` of them lit
  const pips = Math.max(0, Math.min(5, Math.round(o.pips || 0)));
  if (pips > 0 && size >= 16) {
    medallionPips(c, x, y, r, rimW, size, ring, pips);
  }
}

/** Cast shadow, metal rim and inner bevel. Returns the radius of the face inside them. */
function medallionBase(c, x, y, size, ring, rimW) {
  const r = size / 2;
  // soft cast shadow
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = Math.max(1.5, size * 0.12);
  c.shadowOffsetY = Math.max(0.6, size * 0.05);
  c.beginPath();
  c.arc(x, y, r - 0.4, 0, TAU);
  c.fillStyle = rgba(shade(ring, -0.8));
  c.fill();
  c.restore();

  // metal rim, lit from the upper left
  const rg = c.createLinearGradient(x - r, y - r, x + r * 0.8, y + r);
  rg.addColorStop(0, rgba(shade(ring, 0.6)));
  rg.addColorStop(0.4, rgba(ring));
  rg.addColorStop(1, rgba(shade(ring, -0.55)));
  c.beginPath();
  c.arc(x, y, r - Math.max(0.55, size * 0.035), 0, TAU);
  c.fillStyle = rg;
  c.fill();

  // inner bevel: the face sits in a recess, so its edge is dark at the top-left and lit at the
  // bottom-right
  const ri = r - rimW;
  const bg2 = c.createLinearGradient(x - ri, y - ri, x + ri, y + ri);
  bg2.addColorStop(0, rgba(shade(ring, -0.7)));
  bg2.addColorStop(1, rgba(shade(ring, 0.35)));
  c.beginPath();
  c.arc(x, y, ri, 0, TAU);
  c.fillStyle = bg2;
  c.fill();

  return ri - Math.max(0.55, size * 0.03);
}

/** The face: radial gradient in the type colour, light falling from the upper left. */
function medallionFace(c, x, y, rf, bgRGB, face) {
  const fg = c.createRadialGradient(x - rf * 0.35, y - rf * 0.45, rf * 0.05, x, y, rf * 1.08);
  fg.addColorStop(0, rgba(shade(bgRGB, 0.18)));
  fg.addColorStop(0.5, rgba(face));
  fg.addColorStop(1, rgba(shade(face, -0.45)));
  c.beginPath();
  c.arc(x, y, rf, 0, TAU);
  c.fillStyle = fg;
  c.fill();
}

/** Glass sheen across the upper face and a specular glint on the rim. */
function medallionSheen(c, x, y, r, rf, rimW, size) {
  c.save();
  c.beginPath();
  c.arc(x, y, rf, 0, TAU);
  c.clip();
  const sg = c.createLinearGradient(0, y - rf, 0, y);
  sg.addColorStop(0, 'rgba(255,255,255,0.22)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  c.beginPath();
  c.ellipse(x - rf * 0.12, y - rf * 0.52, rf * 0.92, rf * 0.58, 0, 0, TAU);
  c.fillStyle = sg;
  c.fill();
  c.restore();
  // specular glint on the rim
  c.beginPath();
  c.arc(x, y, r - rimW * 0.55, Math.PI * 1.1, Math.PI * 1.42);
  c.strokeStyle = 'rgba(255,252,235,0.8)';
  c.lineWidth = Math.max(0.7, size * 0.032);
  c.lineCap = 'round';
  c.stroke();
}

function medallionPips(c, x, y, r, rimW, size, ring, pips) {
  const pr = Math.max(0.9, size * 0.045), rr = r - rimW * 0.5;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i - 2) * 0.36;
    const px = x - Math.cos(a) * rr, py = y + Math.sin(a) * rr; // left to right
    c.beginPath();
    c.arc(px, py, pr, 0, TAU);
    c.fillStyle = i < pips ? '#fff1b0' : rgba(shade(ring, -0.6));
    c.fill();
    c.lineWidth = Math.max(0.5, pr * 0.45);
    c.strokeStyle = 'rgba(30,20,6,0.85)';
    c.stroke();
  }
}

/**
 * Medallions under 15px: the full bevel, sheen and engraving turn to mush at that size, so this is
 * a filled disk with a thin metal rim and a large, flat, single-colour glyph (tone parts kept,
 * details dropped), clipped to the face.
 */
function paintSmallMedallion(c, key, x, y, size, bgRGB, face, ring, o) {
  const r = size / 2;
  const rimW = Math.max(1, size * 0.075);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 1.2;
  c.shadowOffsetY = 0.6;
  c.beginPath();
  c.arc(x, y, r - 0.3, 0, TAU);
  const rg = c.createLinearGradient(x - r, y - r, x + r * 0.7, y + r);
  rg.addColorStop(0, rgba(shade(ring, 0.5)));
  rg.addColorStop(0.5, rgba(ring));
  rg.addColorStop(1, rgba(shade(ring, -0.55)));
  c.fillStyle = rg;
  c.fill();
  c.restore();

  const rf = r - 0.3 - rimW;
  const fg = c.createLinearGradient(0, y - rf, 0, y + rf);
  fg.addColorStop(0, rgba(shade(bgRGB, 0.1)));
  fg.addColorStop(0.5, rgba(face));
  fg.addColorStop(1, rgba(shade(face, -0.35)));
  c.beginPath();
  c.arc(x, y, rf, 0, TAU);
  c.fillStyle = fg;
  c.fill();
  c.lineWidth = 0.6;
  c.strokeStyle = 'rgba(0,0,0,0.55)';
  c.stroke();

  const color = o.color || (luminance(face) > 0.36 ? GLYPH_DARK : GLYPH_LIGHT);
  c.save();
  c.beginPath();
  c.arc(x, y, rf, 0, TAU);
  c.clip();
  paintGlyph(c, key, x, y, size * 0.72, {
    color,
    flat: true,
    ink: null,
    shadowColor: luminance(color) > 0.3 ? rgba(shade(face, -0.75)) : null,
    shadowOff: 0.5,
    halo: 0,
  });
  c.restore();
}

export function paintIcon(c, key, x, y, size, o) {
  if (o.medallion) {
    paintMedallion(c, key, x, y, size, o);
    return;
  }
  const color = o.color || GLYPH_LIGHT;
  paintGlyph(c, key, x, y, size, {
    color,
    ink: luminance(color) > 0.3 ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.4)',
    shadowColor: null,
    shadowOff: 0,
    halo: o.shadow ? Math.max(2, size * 0.15) : 0,
  });
}

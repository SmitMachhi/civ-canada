// Colour helpers and default colours for painting icons on canvas.

export const TAU = Math.PI * 2;

/** '#rgb' | '#rrggbb' | 'rgb(a)(r,g,b[,a])' -> [r,g,b] or null. */
export function parseColor(c) {
  if (Array.isArray(c)) {
    return c;
  }
  if (typeof c !== 'string') {
    return null;
  }
  let m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (m) {
    let h = m[1];
    if (h.length === 3) {
      h = h.split('').map((ch) => ch + ch).join('');
    }
    const n = parseInt(h, 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c.trim());
  return m ? [+m[1], +m[2], +m[3]] : null;
}

export function luminance(c) {
  const rgb = parseColor(c);
  if (!rgb) {
    return 0;
  }
  const lin = (v) => { v /= 255; return v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

/** k > 0 lightens toward white, k < 0 darkens toward black. */
export const shade = (c, k) => (k >= 0 ? c.map((v) => v + (255 - v) * k)
    : c.map((v) => v * (1 + k)));

export const rgba = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
    : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);

export const GLYPH_LIGHT = '#f8f0d8';

export const GLYPH_DARK = '#1c1710';

export const DEFAULT_BG = '#24384f';

export const DEFAULT_RING = '#c9a45c';

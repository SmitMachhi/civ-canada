// Path-string helpers and shared shapes for the icon set (24x24 box, SVG path syntax).

// icons.js — single-source vector icon set for canvas and DOM.
//
// Every icon is drawn in a 24x24 box as one or more SVG path strings. Filled
// paths use the even-odd rule, so a sub-path inside another one cuts a hole
// (that is how flasks get empty glass, books get spines, etc.). Overlapping
// solid parts are kept in separate path entries so they never cancel out.
//
// Glyphs are two-tone. Each path entry is one of three layers, painted in this order:
//   tone   (T / TS) secondary parts (the person behind, smoke, a box's shaded side) at ~55% of the
//          glyph colour
//   main   (F / S)   the glyph itself, in the glyph colour (a soft top-lit gradient on canvas)
//   detail (D)       thin "engraved" lines on top of the glyph (dark ink on light glyphs)
// Main strokes use one of two weights (2.2 primary, 1.6 secondary) so the set reads as one family.
//
//   svgIcon(id, {size, title})              -> inline <svg> string (currentColor)
//   drawIcon(ctx, id, x, y, size, opts)     -> canvas, centred at x,y (cached sprites, see below)
//   hasIcon(id)                             -> boolean
//
// All drawings are original.

export const f = (n) => +n.toFixed(2);

/** Full circle as a path string. */
export function circle(cx, cy, r) {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0`
    + `a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
}

/** Ellipse rotated by deg around its centre. */
export function ellipse(cx, cy, rx, ry, deg = 0) {
  const a = (deg * Math.PI) / 180;
  const dx = Math.cos(a) * rx, dy = Math.sin(a) * rx;
  const x1 = cx - dx, y1 = cy - dy, x2 = cx + dx, y2 = cy + dy;
  return `M${f(x1)} ${f(y1)}A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x2)} ${f(y2)}`
    + `A${f(rx)} ${f(ry)} ${f(deg)} 1 0 ${f(x1)} ${f(y1)}Z`;
}

/** Polygon from [x,y] pairs. */
export function poly(pts) {
  return 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
}

/** Rotate a list of points around (cx,cy). */
export function rot(pts, cx, cy, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

/** Rounded rectangle. */
export function rrect(x, y, w, h, r) {
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}a${r} ${r} 0 0 1 ${r} ${r}V${f(y + h - r)}`
    + `a${r} ${r} 0 0 1 ${-r} ${r}H${f(x + r)}a${r} ${r} 0 0 1 ${-r} ${-r}V${f(y + r)}`
    + `a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

export function gear(cx, cy, teeth, rOut, rIn, hole) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const t = step * 0.22; // half tooth width (angle)
    const v = step * 0.30; // half valley shoulder
    pts.push([cx + Math.cos(a - v) * rIn, cy + Math.sin(a - v) * rIn]);
    pts.push([cx + Math.cos(a - t) * rOut, cy + Math.sin(a - t) * rOut]);
    pts.push([cx + Math.cos(a + t) * rOut, cy + Math.sin(a + t) * rOut]);
    pts.push([cx + Math.cos(a + v) * rIn, cy + Math.sin(a + v) * rIn]);
  }
  return poly(pts) + circle(cx, cy, hole);
}

/** Star polygon with n points, outer radius r, inner radius r·inner (first point straight up). */
export function star(cx, cy, r, inner = 0.45, n = 5) {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / n, rr = k % 2 ? r * inner : r;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return poly(pts);
}

export const S = (d, width = 2.2) => ({ d, stroke: 'currentColor', width });

export const F = (d) => ({ d });

/** Secondary-tone fill / stroke (drawn behind the main glyph, lighter). */
export const T = (d) => ({ d, tone: true });

export const TS = (d, width = 2.2) => ({ d, stroke: 'currentColor', width, tone: true });

/** Engraved detail line, drawn over the glyph. */
export const D = (d, width = 1.1) => ({ d, detail: true, width });

// Shared shapes ---------------------------------------------------------
export const BOLT = (ox = 0, oy = 0, k = 1) =>
  poly([[13.2, 7.5], [8.6, 14], [11.6, 14], [10.6, 19], [15.4, 12.2], [12.4, 12.2], [13.2, 7.5]]
    .map(([x, y]) => [ox + 12 + (x - 12) * k, oy + 13 + (y - 13) * k]));

export const DROP = 'M12 2.2C12 2.2 4.8 10.4 4.8 15.2a7.2 7.2 0 0 0 14.4 0' +
    'C19.2 10.4 12 2.2 12 2.2Z';

export const FLAME = 'M12.6 1.8c.4 3.6 5.9 6.2 5.9 12.4a6.5 6.5 0 0 1-13 0' +
    'c0-3.2 1.8-5.4 3.1-6.6-.1 2.2.8 3.6 2 4-.6-3.6.3-7.1 2-9.8Z';

export const PERSON_A = [
  F(circle(8.6, 7.2, 3.3)),
  F('M2.4 20.5v-1.2a6.2 6.2 0 0 1 12.4 0v1.2Z'),
];

export const PERSON_B = [
  F(circle(17.2, 8.4, 2.7)),
  F('M16.1 20.5v-1.6c0-1.9-.6-3.7-1.7-5a5.2 5.2 0 0 1 7.2 4.8v1.8Z'),
];

export const HOUSE = 'M12 2.6L22.4 11.6H19.4V21.4H14.4V15.4H9.6V21.4H4.6V11.6H1.6Z';

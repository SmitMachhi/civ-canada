// icons.js — single-source vector icon set for canvas and DOM.
//
// Every icon is drawn in a 24x24 box as one or more SVG path strings. Filled
// paths use the even-odd rule, so a sub-path inside another one cuts a hole
// (that is how flasks get empty glass, books get spines, etc.). Overlapping
// solid parts are kept in separate path entries so they never cancel out.
//
// Glyphs are two-tone. Each path entry is one of three layers, painted in this order:
//   tone   (T / TS)  secondary parts (the person behind, smoke, a box's shaded side) at ~55% of
//                    the glyph colour
//   main   (F / S)   the glyph itself, in the glyph colour (a soft top-lit gradient on canvas)
//   detail (D)       thin "engraved" lines on top of the glyph (dark ink on light glyphs)
// Main strokes use one of two weights (2.2 primary, 1.6 secondary) so the set reads as one family.
//
//   svgIcon(id, {size, title})              -> inline <svg> string (currentColor)
//   drawIcon(ctx, id, x, y, size, opts)     -> canvas, centred at x,y (cached sprites, canvas.js)
//   hasIcon(id)                             -> boolean
//
// All drawings are original.

import { ICONS, RAW, TONE_ALPHA, ordered, resolve } from './icons/registry.js';

export { ALIASES, ICONS } from './icons/registry.js';
export { clearIconCache, drawIcon } from './icons/canvas.js';

export function hasIcon(id) {
  return resolve(id) !== null;
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

export function svgIcon(id, { size = 18, title = '' } = {}) {
  const key = resolve(id);
  const icon = key ? RAW[key] : null;
  const a11y = title ? `role="img" aria-label="${esc(title)}"`
    : 'role="img" aria-hidden="true" focusable="false"';
  const head = `<svg class="icon icon-${esc(id)}" ${a11y} width="${size}" height="${size}"`
    + ' viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"'
    + ' style="vertical-align:middle;flex:none">';
  const t = title ? `<title>${esc(title)}</title>` : '';
  if (!icon) {
    return `${head}${t}</svg>`;
  }
  // Detail lines are hairlines at DOM sizes; below 16px they only add mud, so leave them out.
  const body = ordered(icon.paths).filter((p) => !(p.detail && size < 16)).map((p) => {
    const op = p.tone ? ` opacity="${TONE_ALPHA}"` : '';
    if (p.detail) {
      return `<path d="${p.d}" fill="none" stroke="#000" stroke-opacity=".38"`
        + ` stroke-width="${p.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    if (p.stroke) {
      return `<path d="${p.d}" fill="none" stroke="${p.stroke}" stroke-width="${p.width ?? 2}"`
        + ` stroke-linecap="round" stroke-linejoin="round"${op}/>`;
    }
    return `<path d="${p.d}" fill="${p.fill ?? 'currentColor'}" fill-rule="evenodd"${op}/>`;
  }).join('');
  return `${head}${t}${body}</svg>`;
}

/** Ids of all drawable icons (canonical + aliases). */
export const ICON_IDS = Object.keys(ICONS);

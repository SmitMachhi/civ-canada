// Original advisor emblems: a gilded medallion with a simple glyph, drawn as inline SVG.
import { esc } from "./util.js";
import { GLYPHS } from "./glyphs.js";

const leaf = (x, y, rot) => `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="2.4"
  ry="5.2" transform="rotate(${rot.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})"
  fill="#fff4d2" stroke="#2a1d08" stroke-width="1"/>`;

/** A laurel wreath around a small flame (the Culture glyph). */
function wreath() {
  const leaves = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const th = ((28 + k * 23) * Math.PI) / 180; // from the bottom of the circle, up each side
      const x = 32 + side * 16 * Math.sin(th), y = 34 + 16 * Math.cos(th);
      // the leaf's long axis along the circle's tangent, tipped a little outward
      const rot = (Math.atan2(-side * Math.cos(th), -Math.sin(th)) * 180) / Math.PI + side * 22;
      leaves.push(leaf(x, y, rot));
    }
  }
  return `<path d="M27.5 49.4A16 16 0 0 1 18.6 24.5M36.5 49.4A16 16 0 0 0 45.4 24.5"
    fill="none" stroke="#2a1d08" stroke-width="1.4"/>${leaves.join("")}
    <path d="M27 48.5c2 1.6 8 1.6 10 0" fill="none" stroke="#b4872f" stroke-width="2"
    stroke-linecap="round"/><path d="M32 19c4.5 5 6.5 9 6.5 13a6.5 6.5 0 0 1-13 0c0-3 1.5-5
    3-7 .5 2.5 1.5 3.5 2.5 3.5 0-3.5-.5-6 1-9.5z" fill="#ffe08a" stroke="#2a1d08"
    stroke-width="1.3" stroke-linejoin="round"/><path d="M32 29c1.8 2 2.6 3.4 2.6 4.8a2.6 2.6 0
    0 1-5.2 0c0-1.4.9-2.9 2.6-4.8z" fill="#e0763a"/>`;
}

const glyphOf = (id) => (id === "culture" ? wreath() : GLYPHS[id] || GLYPHS.explorer);

/** The medallion SVG for an advisor ({id, color, dark}). */
export function emblem(adv, size = 48, title = "") {
  const gid = `advg-${adv.id}-${size}`;
  const a11y = title ? `role="img" aria-label="${esc(title)}"`
    : `aria-hidden="true" focusable="false"`;
  return `<svg class="csl-emblem" ${a11y} width="${size}" height="${size}" viewBox="0 0 64 64"
    xmlns="http://www.w3.org/2000/svg"><defs>
    <radialGradient id="${gid}-d" cx="40%" cy="35%" r="70%"><stop offset="0"
      stop-color="${esc(adv.color)}"/><stop offset="1" stop-color="${esc(adv.dark)}"/>
    </radialGradient>
    <linearGradient id="${gid}-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0"
      stop-color="#f6dc8a"/><stop offset=".5" stop-color="#b4872f"/><stop offset="1"
      stop-color="#6e5020"/></linearGradient></defs>
    <circle cx="32" cy="32" r="31" fill="#120d06"/>
    <circle cx="32" cy="32" r="29.5" fill="url(#${gid}-r)"/>
    <circle cx="32" cy="32" r="25.5" fill="url(#${gid}-d)" stroke="#2a1d08" stroke-width="1.2"/>
    <path d="M14 22a22 22 0 0 1 36 0" fill="none" stroke="rgba(255,240,200,.18)" stroke-width="3"
      stroke-linecap="round"/>${glyphOf(adv.id)}</svg>`;
}

/** The council's own mark: a pillared hall (the top-bar button and the Council tab). */
export const councilSvg = (size = 16) => `<svg class="icon" width="${size}" height="${size}"
  viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.5 3 7v2h18V7z"
  fill="currentColor"/><path d="M5 10.5h2.6v7H5zM10.7 10.5h2.6v7h-2.6zM16.4 10.5H19v7h-2.6zM3.5
  19h17v2.5h-17z" fill="currentColor"/></svg>`;

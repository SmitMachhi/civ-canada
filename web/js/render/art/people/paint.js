// Colouring and painting a citizen figure: the skin, hair and cloth palette per variant, role
// colours, and the canvas painter.
import { CITIZEN_KINDS } from "../people.js";

const SKIN = "#d9a982"; // one neutral tone for every figure (see the header)

const HAIR = ["#2a1d14", "#5a3a22", "#1c1a18", "#8a5a2a", "#3a2a1c", "#c9a060"];

// variant → a slight darken (−) / lighten (+) of the category colour
const CLOTH_SHADE = [0, -0.1, 0.08, -0.05, 0.12];

function shade(hex, amt) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || "");
  if (!m || !amt) {
    return hex;
  }
  const n = parseInt(m[1], 16);
  const ch = (v) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const INK = "rgba(28,20,12,.92)";

function grey(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) {
    return hex;
  }
  const n = parseInt(m[1], 16);
  const l = Math.round(0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255));
  const v = Math.round(110 + l * 0.35);
  return `rgb(${v},${v},${v - 4})`;
}

export function palette(def, variant, dim) {
  const v = Math.abs(variant | 0);
  const p = {
    skin: SKIN, hair: HAIR[(v * 3 + 1) % HAIR.length],
        cloth: shade(def.cloth, CLOTH_SHADE[v % CLOTH_SHADE.length]),
        accent: def.accent || "#f2d27a",
    light: "#f4f1ea", dark: "#22262e", metal: "#9aa3ad", gold: "#f2d27a",
  };
  if (dim) {
    for (const k of Object.keys(p)) {
      p[k] = grey(p[k]);
    }
  }
  return p;
}

export function resolve(c, pal, dim) {
  if (c == null || c === "none") {
    return null;
  }
  return pal[c] || (dim && c.startsWith("#") ? grey(c) : c);
}

const pathCache = new Map();

const path2d = (d) => {
  let p = pathCache.get(d);
  if (!p) {
    pathCache.set(d, (p = new Path2D(d)));
  }
  return p;
};

export function paintFigure(g, kind, pal, dim, { disk = null, shadow = true, upx = 2 } = {}) {
  const def = CITIZEN_KINDS[kind];
  if (disk) {
    g.beginPath();
    g.arc(12, 12.4, 11.6, 0, Math.PI * 2);
    g.fillStyle = disk;
    g.fill();
  }
  if (shadow) {
    g.beginPath();
    g.ellipse(12, 23, 8, 1.1, 0, 0, Math.PI * 2);
    g.fillStyle = dim ? "rgba(0,0,0,.12)" : "rgba(0,0,0,.25)";
    g.fill();
  }
  g.lineJoin = "round";
  g.lineCap = "round";
  for (const sh of def.shapes()) {
    const p = path2d(sh.d);
    const fill = resolve(sh.fill, pal, dim);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p, "evenodd");
    }
    if (sh.stroke) {
      g.strokeStyle = resolve(sh.stroke, pal, dim);
      g.lineWidth = sh.w || 1;
      g.stroke(p);
    }
    if (sh.ink) {
      g.strokeStyle = dim ? "rgba(60,60,60,.6)" : INK;
      g.lineWidth = Math.max(0.85, 1.4 / upx); // at least ~1.4 device px
      g.stroke(p);
    }
  }
}

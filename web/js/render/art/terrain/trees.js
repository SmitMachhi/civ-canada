// Trees: deciduous and conifer palettes and figures, forest clumps and single trees.
import { rng } from "../sprites.js";
import { TAU, softShadow } from "./paint.js";

export const DECID = [
  { deep: "#203a17", dark: "#2f5220", mid: "#4f7d2e", light: "#80ab49", hi: "#bcd77d" },
  { deep: "#2a3f16", dark: "#3e5c22", mid: "#678c34", light: "#9bbd55", hi: "#d2e391" },
  { deep: "#1b3416", dark: "#2a4a1f", mid: "#3f6b2c", light: "#6b9a43", hi: "#a6c873" },
  { deep: "#3a3412", dark: "#5c5420", mid: "#8c8132", light: "#bfa54a", hi: "#e7cf82" },
  { deep: "#3c2410", dark: "#6a3c1a", mid: "#a35c2a", light: "#cf8a3e", hi: "#efc27a" },
];

export const CONIF = [
  { deep: "#0d2318", dark: "#163423", mid: "#25523a", light: "#3e7650", hi: "#6e9e6e" },
  { deep: "#10281a", dark: "#1b3a26", mid: "#2f5f3a", light: "#4d8455", hi: "#82b078" },
  { deep: "#0c2420", dark: "#132e28", mid: "#1f4a3f", light: "#356c5a", hi: "#629682" },
];

/**
 * Deciduous tree with its base at (x, y) and height h: trunk, a canopy of shaded lobes, highlight
 * dabs.
 */
export function decidTree(g, x, y, h, pal, px, shadow = true) {
  if (shadow) {
    softShadow(g, x + h * 0.24, y - h * 0.01, h * 0.42, h * 0.13, 0.34);
  }
  g.fillStyle = "#4a3622";
  g.fillRect(x - h * 0.035, y - h * 0.42, h * 0.07, h * 0.42);
  g.fillStyle = "#2a1e12";
  g.fillRect(x + h * 0.005, y - h * 0.42, h * 0.03, h * 0.42);
  const r = h * 0.3, cx = x, cy = y - h * 0.64;
  const lobes = [
    [-0.5, 0.18, 0.72], [0.52, 0.22, 0.7], [0.02, -0.42, 0.78],
    [-0.22, 0.4, 0.66], [0.28, 0.42, 0.64], [0, 0.02, 0.9],
  ];
  const body = (grow) => {
    g.beginPath();
    for (const [dx, dy, f] of lobes) {
      g.moveTo(cx + dx * r + f * r + grow, cy + dy * r);
      g.arc(cx + dx * r, cy + dy * r, f * r + grow, 0, TAU);
    }
  };
  body(px * 1.1);
  g.fillStyle = "rgba(18,28,10,.8)";
  g.fill();
  body(0);
  g.fillStyle = pal.dark;
  g.fill();
  decidLobes(g, lobes, cx, cy, r, pal);
  // Dark underside.
  g.save();
  body(0);
  g.clip();
  g.fillStyle = "rgba(10,25,5,.32)";
  g.beginPath();
  g.ellipse(cx + r * 0.25, cy + r * 1.05, r * 1.1, r * 0.55, 0, 0, TAU);
  g.fill();
  g.restore();
  if (h / px > 18) {
    decidHighlights(g, cx, cy, r, pal);
  }
}

// Lobes back to front, each lit from the upper left; lobes on the lit side are brighter.
function decidLobes(g, lobes, cx, cy, r, pal) {
  for (const [dx, dy, f] of [...lobes].sort((p, q) => p[1] - q[1])) {
    const lx = cx + dx * r, ly = cy + dy * r, lr = f * r;
    const gr = g.createRadialGradient(lx - lr * 0.4, ly - lr * 0.45, lr * 0.05, lx, ly, lr * 1.05);
    const lit = dx + dy < -0.2;
    gr.addColorStop(0, lit ? pal.hi : pal.light);
    gr.addColorStop(0.45, lit ? pal.light : pal.mid);
    gr.addColorStop(1, pal.dark);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(lx, ly, lr, 0, TAU);
    g.fill();
  }
}

function decidHighlights(g, cx, cy, r, pal) {
  g.fillStyle = pal.hi;
  g.globalAlpha = 0.7;
  for (const [dx, dy, f] of [[-0.45, -0.25, 0.14], [-0.1, -0.7, 0.12], [-0.6, 0.15, 0.1]]) {
    g.beginPath();
    g.arc(cx + dx * r, cy + dy * r, f * r, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * Conifer with its base at (x, y) and height h: stacked two-tone tiers, optional snow on the tier
 * tops.
 */
export function conifTree(g, x, y, h, pal, px, shadow = true, snow = false) {
  if (shadow) {
    softShadow(g, x + h * 0.26, y, h * 0.34, h * 0.1, 0.34);
  }
  g.fillStyle = "#3a2a1a";
  g.fillRect(x - h * 0.025, y - h * 0.16, h * 0.05, h * 0.16);
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const yb = y - h * (0.1 + t * 0.24);
    const ya = t === tiers - 1 ? y - h : yb - h * (0.42 - t * 0.04);
    const wd = h * (0.25 - t * 0.055);
    conifTier(g, x, ya, yb, wd, h, pal, px);
    if (snow) {
      g.fillStyle = "rgba(245,249,253,.92)";
      g.beginPath();
      g.moveTo(x, ya);
      g.quadraticCurveTo(x - wd * 0.2, ya + (yb - ya) * 0.3, x - wd * 0.55, ya + (yb - ya) * 0.62);
      g.lineTo(x - wd * 0.1, ya + (yb - ya) * 0.45);
      g.lineTo(x + wd * 0.2, ya + (yb - ya) * 0.35);
      g.closePath();
      g.fill();
    }
  }
  if (h / px > 20) {
    g.strokeStyle = pal.hi;
    g.globalAlpha = 0.55;
    g.lineWidth = px;
    g.beginPath();
    g.moveTo(x - h * 0.02, y - h * 0.95);
    g.lineTo(x - h * 0.09, y - h * 0.62);
    g.stroke();
    g.globalAlpha = 1;
  }
}

/** One conifer tier from its tip (x, ya) down to its base line yb, wd wide, lit from the left. */
function conifTier(g, x, ya, yb, wd, h, pal, px) {
  g.beginPath();
  g.moveTo(x, ya);
  g.quadraticCurveTo(x - wd * 0.3, yb - (yb - ya) * 0.35, x - wd, yb);
  g.lineTo(x - wd * 0.45, yb - h * 0.025);
  g.lineTo(x, yb + h * 0.02);
  g.lineTo(x + wd * 0.45, yb - h * 0.025);
  g.lineTo(x + wd, yb);
  g.quadraticCurveTo(x + wd * 0.3, yb - (yb - ya) * 0.35, x, ya);
  g.closePath();
  g.strokeStyle = pal.deep;
  g.lineWidth = px * 1.6;
  g.stroke();
  const gr = g.createLinearGradient(x - wd, 0, x + wd, 0);
  gr.addColorStop(0, pal.light);
  gr.addColorStop(0.46, pal.mid);
  gr.addColorStop(0.54, pal.dark);
  gr.addColorStop(1, pal.deep);
  g.fillStyle = gr;
  g.fill();
}

/** Palette for one tree: conifers from CONIF, the rest from DECID (mixed woods use 5 shades). */
export function treePalette(conif, kind, r) {
  if (conif) {
    return CONIF[Math.floor(r() * CONIF.length)];
  }
  return DECID[Math.floor(r() * (kind === "mixed" ? 5 : 4))];
}

export function paintClump(g, upx, v, kind) {
  const r = rng(v * 7919 + kind.length * 131 + 7);
  const px = 1 / upx;
  const n = 5 + Math.floor(r() * 3);
  const trees = [];
  for (let k = 0; k < n; k++) {
    const ang = (k / n) * TAU + r() * 0.6;
    const rad = k === 0 ? 0 : 0.6 + r() * 0.4;
    const conif = kind.startsWith("conif") || (kind === "mixed" && r() < 0.5);
    trees.push({
      x: Math.cos(ang) * 0.3 * rad, y: Math.sin(ang) * 0.1 * rad, conif,
      h: conif ? 0.44 + r() * 0.14 : 0.36 + r() * 0.1,
      pal: treePalette(conif, kind, r),
    });
  }
  trees.sort((p, q) => p.y - q.y);
  softShadow(g, 0.14, 0.03, 0.46, 0.14, 0.3);
  for (const t of trees) {
    softShadow(g, t.x + t.h * 0.24, t.y, t.h * 0.36, t.h * 0.1, 0.22);
  }
  for (const t of trees) {
    if (t.conif) {
      conifTree(g, t.x, t.y, t.h, t.pal, px, false, kind === "conifsnow");
    } else {
      decidTree(g, t.x, t.y, t.h, t.pal, px, false);
    }
  }
}

export function paintTree(g, upx, v, kind) {
  const px = 1 / upx;
  if (kind === "conif") {
    conifTree(g, 0, 0, 0.5, CONIF[v % CONIF.length], px);
  } else {
    decidTree(g, 0, 0, 0.44, DECID[v % 4], px);
  }
}

// The open sea under the land: soft blending between sea tiles of different depth, and the
// world-anchored wave and mottle texture.
import { hash01 } from "../../../hex.js";
import { WATER_LAKE } from "./ids.js";

/**
 * Soften the steps between sea tiles of different depth: each sea cell whose colour differs from a
 * sea neighbour spreads its own colour over its edges with a soft radial falloff (lakes are one
 * colour anyway).
 */
export function blendWaterTiles(ctx, w, cells, Rpx) {
  if (Rpx < 6 || !w.rgb) {
    return;
  }
  const { grid, water, rgb } = w;
  const R = grid.R, r1 = R * 1.25;
  for (const i of cells) {
    const wt = water[i];
    if (!wt || wt === WATER_LAKE) {
      continue;
    }
    const c = rgb[i];
    let diff = false;
    for (let d = 0; d < 6 && !diff; d++) {
      const j = grid.neighbour(i, d);
      if (j < 0 || !water[j] || water[j] === WATER_LAKE) {
        continue;
      }
      const q = rgb[j];
      diff = Math.abs(c[0] - q[0]) + Math.abs(c[1] - q[1]) + Math.abs(c[2] - q[2]) > 3;
    }
    if (!diff) {
      continue;
    }
    const x = grid.cx(i), y = grid.cy(i);
    const gr = ctx.createRadialGradient(x, y, R * 0.45, x, y, r1);
    gr.addColorStop(0, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},.6)`);
    gr.addColorStop(1, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(x - r1, y - r1, 2 * r1, 2 * r1);
  }
}

const newCanvas = (wd, ht) => {
  if (typeof document !== "undefined") {
    const cv = document.createElement("canvas");
    cv.width = wd;
    cv.height = ht;
    return cv;
  }
  return new OffscreenCanvas(wd, ht);
};

// Two screen-space patterns with sizes that don't share a small common multiple (128 and 211 css
// px), so the repetition is hard to spot: crisp wave marks (a pale crest over a dark trough) and
// soft light/dark mottling.
const WAVE_TILE = 128, MOTTLE_TILE = 211;
export let patterns = null; // {ctx, dpr, waves, mottle}

/** Pattern opacity by zoom (px per hex radius): `far` under 6, `mid` under 10, else `near`. */
export function zoomAlpha(Rpx, far, mid, near) {
  if (Rpx < 6) {
    return far;
  }
  return Rpx < 10 ? mid : near;
}

/** Wave mark kind from a 0 to 1 roll: 2 for the lowest 35%, 1 up to 70%, else 0. */
function markKind(roll) {
  if (roll < 0.35) {
    return 2;
  }
  return roll < 0.7 ? 1 : 0;
}

function makeWaveTile(dpr) {
  const size = WAVE_TILE;
  const cv = newCanvas(Math.round(size * dpr), Math.round(size * dpr));
  const g = cv.getContext("2d");
  g.scale(dpr, dpr);
  g.lineCap = "round";
  g.lineJoin = "round";
  const marks = [];
  for (let k = 0; k < 15; k++) {
    marks.push({
      x: hash01(k, 41) * size, y: hash01(k, 42) * size,
      len: 6 + hash01(k, 43) * 9, a: 0.07 + hash01(k, 44) * 0.09,
      kind: markKind(hash01(k, 45)),
    });
  }
  for (const pass of [0, 1]) {
    for (const m of marks) {
      g.beginPath();
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          waveShape(g, m, ox, oy, pass ? 0 : 1.1);
        }
      }
      g.strokeStyle = pass ? `rgba(196,230,252,${m.a})` : `rgba(4,22,40,${m.a * 0.9})`;
      g.lineWidth = pass ? 1 : 1.2;
      g.stroke();
    }
  }
  return cv;
}

/** Wave mark kind 0: one crescent, 1: a double hump, 2: two stacked crescents (a little swell). */
function waveShape(g, m, ox, oy, dy) {
  const crest = (x, y, len) => {
    g.moveTo(x - len, y + len * 0.12);
    g.quadraticCurveTo(x, y - len * 0.38, x + len, y + len * 0.12);
  };
  const hump = (x, y, len) => {
    g.moveTo(x - len, y);
    g.quadraticCurveTo(x - len / 2, y - len * 0.36, x, y);
    g.quadraticCurveTo(x + len / 2, y - len * 0.36, x + len, y);
  };
  const x = m.x + ox, y = m.y + oy + dy;
  if (m.kind === 1) {
    hump(x, y, m.len * 0.75);
  } else {
    crest(x, y, m.len * 0.6);
  }
  if (m.kind === 2) {
    crest(x + m.len * 0.35, y + m.len * 0.55, m.len * 0.42);
  }
}

function makeMottleTile(dpr) {
  const size = MOTTLE_TILE;
  const cv = newCanvas(Math.round(size * dpr), Math.round(size * dpr));
  const g = cv.getContext("2d");
  g.scale(dpr, dpr);
  for (let k = 0; k < 14; k++) {
    const x = hash01(k, 71) * size, y = hash01(k, 72) * size, r = 26 + hash01(k, 73) * 46;
    const light = hash01(k, 74) < 0.5;
    const a = 0.025 + hash01(k, 75) * 0.03;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = x + ox, cy = y + oy;
        if (cx + r < 0 || cy + r < 0 || cx - r > size || cy - r > size) {
          continue;
        }
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, light ? `rgba(120,190,230,${a})` : `rgba(0,10,25,${a * 1.4})`);
        gr.addColorStop(1, light ? "rgba(120,190,230,0)" : "rgba(0,10,25,0)");
        g.fillStyle = gr;
        g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
    }
  }
  return cv;
}

/**
 * Wave marks and mottling over the whole canvas, in screen pixels (same size at every zoom) but
 * anchored to the world. Drawn before the land tiles, so only the water keeps them. Leaves the
 * identity transform set.
 */
export function drawOceanTexture(ctx, vp, opts = {}) {
  const { s, dpr } = vp;
  if (!patterns || patterns.dpr !== dpr || patterns.ctx !== ctx) {
    patterns = {
      ctx, dpr,
      waves: ctx.createPattern(makeWaveTile(dpr), "repeat"),
      mottle: ctx.createPattern(makeMottleTile(dpr), "repeat"),
    };
  }
  // One pattern pixel = one device pixel; the pattern origin sits at world (0, 0).
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const ox = -vp.x0 * s * dpr, oy = -vp.y0 * s * dpr;
  const Rpx = opts.Rpx ?? 20;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  patterns.mottle.setTransform(new DOMMatrix([1, 0, 0, 1, ox, oy]));
  ctx.fillStyle = patterns.mottle;
  ctx.fillRect(0, 0, W, H);
  // Zoomed far out the marks are as big as a province: keep them quieter there.
  ctx.globalAlpha = zoomAlpha(Rpx, 0.55, 0.75, 1);
  patterns.waves.setTransform(new DOMMatrix([1, 0, 0, 1, ox, oy]));
  ctx.fillStyle = patterns.waves;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

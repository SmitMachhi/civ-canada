// Ground helpers for the landmark sites (sites/landmarks.js). Unit coordinates: the plinth top
// is the ellipse (0, 0.36) rx 0.98 ry 0.34; art stands from about y -1.4 to the plinth.
import { ink } from "./paint.js";

/**
 * The plinth's ground plane in the map's angled view: ground point (u, v), each in -0.7..0.7
 * (u runs to the lower right, v to the lower left, like city/iso.js), to unit screen coordinates.
 * The square |u|, |v| <= 0.7 fills the plinth top; heights are drawn straight up (y - h).
 */
export const plinthIso = (u, v) => [(u - v) * 0.69, 0.36 + (u + v) * 0.24];

/** Corners [N, E, S, W] of a box footprint centred at ground (u, v), half sizes a (u), b (v). */
export function plinthFoot(u, v, a, b) {
  return [plinthIso(u - a, v - b), plinthIso(u + a, v - b), plinthIso(u + a, v + b),
    plinthIso(u - a, v + b)];
}

/** Begins the path of the plinth top inside its rim: clip ground to it and the red ring stays. */
export function plinthTop(g) {
  g.beginPath();
  g.ellipse(0, 0.36, 0.9, 0.285, 0, 0, Math.PI * 2);
}

/** Begins a closed, rounded path through the corners pts [[x, y], ...] (it cuts each corner). */
export function smoothPath(g, pts) {
  const n = pts.length;
  const mid = (k) => {
    const a = pts[k % n], b = pts[(k + 1) % n];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  g.beginPath();
  g.moveTo(...mid(n - 1));
  for (let k = 0; k < n; k++) {
    g.quadraticCurveTo(pts[k][0], pts[k][1], ...mid(k));
  }
  g.closePath();
}

function crestPath(g, crest, round) {
  g.beginPath();
  g.moveTo(crest[0][0], crest[0][1]);
  for (let k = 1; k < crest.length - 1; k++) {
    const [x, y] = crest[k], [nx, ny] = crest[k + 1];
    if (round) {
      g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    } else {
      g.lineTo(x, y);
    }
  }
  g.lineTo(...crest[crest.length - 1]);
  g.closePath();
}

/**
 * A mountain mass behind the plinth: its crest [[x, y], ...] from the left foot to the right
 * foot (both on the plinth's back edge), filled and inked. Under every stretch of crest that
 * falls to the right lies a face in shade (light from the upper left), between the ridge under
 * its top (leaning `ridge` per unit of height) and the gully under its low end (leaning `lean`).
 * `round` wears the summits into domes. `inside()` paints the caller's snow, rock and ice,
 * clipped to the mass, before the outline.
 */
export function massif(g, upx, crest, o) {
  const { fill, shadeFill, lean = 0.4, ridge = 0.12, round = false, inside } = o;
  const foot = Math.max(crest[0][1], crest[crest.length - 1][1]);
  crestPath(g, crest, round);
  g.fillStyle = fill;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = shadeFill;
  for (let k = 0; k < crest.length - 1; k++) {
    const [x0, y0] = crest[k], [x1, y1] = crest[k + 1];
    if (y1 > y0) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.lineTo(x1 + (foot - y1) * lean, foot);
      g.lineTo(x0 + (foot - y0) * ridge, foot);
      g.fill();
    }
  }
  inside?.();
  g.restore();
  crestPath(g, crest, round);
  ink(g, upx, 1.1);
}

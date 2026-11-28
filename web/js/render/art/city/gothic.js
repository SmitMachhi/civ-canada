// Gothic Revival pieces shared by the Parliament Hill buildings: hipped copper roofs and pointed
// arches drawn flat on a wall face.
import { css, shade } from "../../../color.js";
import { fillPoly, iso } from "./iso.js";

// The four roof faces by footprint edge, with the ridge ends each one meets (A: the N end of the
// ridge, B: the S end) and its shade: back faces catch the light, the SE face is in shadow.
const ALONG_B = [["N", "E", ["A"], -0.12], ["W", "N", ["A", "B"], 0.26],
  ["S", "W", ["B"], 0.12], ["E", "S", ["B", "A"], -0.28]];
const ALONG_A = [["N", "E", ["B", "A"], -0.12], ["W", "N", ["A"], 0.26],
  ["S", "W", ["A", "B"], 0.12], ["E", "S", ["B"], -0.28]];

/**
 * A hipped roof (a pyramid when a = b) on the box at screen (x, y) with half sizes a (along A) and
 * b (along B), eaves at height z, rising hr. The ridge runs along the longer side.
 */
export function hipRoof(p, x, y, a, b, z, hr, roof) {
  const at = (u, v, h) => {
    const [dx, dy] = iso(u, v);
    return [x + dx, y + dy - h];
  };
  const k = { N: at(-a, -b, z), E: at(a, -b, z), S: at(a, b, z), W: at(-a, b, z) };
  const alongB = b >= a, d = Math.abs(b - a);
  k.A = alongB ? at(0, -d, z + hr) : at(-d, 0, z + hr);
  k.B = alongB ? at(0, d, z + hr) : at(d, 0, z + hr);
  for (const [c0, c1, ridge, s] of alongB ? ALONG_B : ALONG_A) {
    fillPoly(p.g, [k[c0], k[c1], ...ridge.map((r) => k[r])], css(shade(roof, s)));
  }
  if (p.detail >= 1) {
    const g = p.g;
    // the front hips and the ridge
    const w = alongB ? k.B : k.A;
    g.beginPath();
    g.moveTo(k.W[0], k.W[1]);
    g.lineTo(w[0], w[1]);
    g.moveTo(k.A[0], k.A[1]);
    g.lineTo(k.B[0], k.B[1]);
    g.lineTo(k.S[0], k.S[1]);
    g.strokeStyle = css(shade(roof, 0.45), 0.7);
    g.lineWidth = p.px(0.5);
    g.stroke();
  }
  return k;
}

/**
 * Run draw(len) with the canvas mapped onto the wall face from ground point A to ground point B:
 * x runs along the face (0 at A, len at B, km) and y is plain screen y (up is negative).
 */
export function onFace(g, A, B, draw) {
  const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
  g.save();
  g.transform(dx / len, dy / len, 0, 1, A[0], A[1]);
  draw(len);
  g.restore();
}

/** Adds a pointed (lancet) arch of width w, springing from y0 - h + w * 0.55, to the path. */
export function lancet(g, cx, y0, w, h) {
  const l = cx - w / 2, r = cx + w / 2, spring = y0 - h + w * 0.55;
  g.moveTo(l, y0);
  g.lineTo(l, spring);
  g.quadraticCurveTo(l, y0 - h + w * 0.12, cx, y0 - h);
  g.quadraticCurveTo(r, y0 - h + w * 0.12, r, spring);
  g.lineTo(r, y0);
  g.closePath();
}

/** Rows of lancet windows across a face of length len (inside onFace), between t0 and len - t0. */
export function lancetRows(g, len, t0, rows, pitch, style) {
  const n = Math.max(1, Math.floor((len - 2 * t0) / pitch));
  const step = (len - 2 * t0) / n;
  g.beginPath();
  for (const [z, h] of rows) {
    for (let k = 0; k < n; k++) {
      lancet(g, t0 + step * (k + 0.5), -z, step * 0.42, h);
    }
  }
  g.fillStyle = style;
  g.fill();
}

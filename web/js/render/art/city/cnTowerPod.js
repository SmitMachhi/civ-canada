// The CN Tower's two pods (cnTower.js): the main pod, a white radome ring under the dark glass
// decks and a pale crown, and the small SkyPod below the antenna.
import { css, shade } from "../../../color.js";

export const CONCRETE = [222, 216, 204];
const GLASS = [50, 64, 84], RADOME = [246, 245, 240];
// A level circle of screen half width r is drawn as an ellipse r by r * KE. The tile's view
// gives 0.577; the pods are drawn a little flatter so their bands read at a few px.
const KE = 0.45;

/**
 * A level ring at screen (x, y): half width r0 at the bottom, r1 at height h, lit from the left;
 * its top is closed with `top` when given. Returns the y of its top.
 */
function ring(p, x, y, r0, r1, h, side, top) {
  const g = p.g;
  g.beginPath();
  g.ellipse(x, y, r0, r0 * KE, 0, 0, Math.PI);
  g.lineTo(x - r1, y - h);
  g.ellipse(x, y - h, r1, r1 * KE, 0, Math.PI, 0, true);
  g.closePath();
  const r = Math.max(r0, r1);
  const gr = g.createLinearGradient(x - r, 0, x + r, 0);
  gr.addColorStop(0, css(shade(side, 0.1)));
  gr.addColorStop(0.42, css(side));
  gr.addColorStop(1, css(shade(side, -0.42)));
  g.fillStyle = gr;
  g.fill();
  if (p.detail >= 1) {
    g.strokeStyle = "rgba(28,22,16,.5)";
    g.lineWidth = p.px(0.5);
    g.stroke();
  }
  if (top) {
    g.beginPath();
    g.ellipse(x, y - h, r1, r1 * KE, 0, 0, Math.PI * 2);
    g.fillStyle = css(top);
    g.fill();
  }
  return y - h;
}

/**
 * The main pod on the shaft's top at screen (x, y), r its half width, w the shaft's width there.
 * Returns the y of its roof, where the upper shaft starts.
 */
export function drawPod(p, x, y, r, w) {
  // the flared underside, the radome (a white ring, rounded in two bands), the glass decks
  // overhanging it, the crown and the roof plant
  let t = ring(p, x, y, w * 0.6, r * 0.88, r * 0.3, shade(CONCRETE, -0.34));
  t = ring(p, x, t, r * 0.92, r * 1.02, r * 0.17, shade(RADOME, -0.06));
  t = ring(p, x, t, r * 1.02, r * 0.97, r * 0.17, RADOME);
  const deck = t;
  t = ring(p, x, t, r * 0.96, r, r * 0.46, GLASS, shade(CONCRETE, -0.04));
  if (p.detail >= 1) {
    // the lit lines of two decks' windows round the glass
    const g = p.g;
    g.beginPath();
    for (const f of [0.34, 0.7]) {
      const rr = r * (0.96 + 0.04 * f), cy = deck - r * 0.46 * f;
      g.moveTo(x + rr * Math.cos(0.25), cy + rr * KE * Math.sin(0.25));
      g.ellipse(x, cy, rr, rr * KE, 0, 0.25, Math.PI - 0.25);
    }
    g.strokeStyle = "rgba(176,204,224,.6)";
    g.lineWidth = p.px(0.45);
    g.stroke();
  }
  t = ring(p, x, t, r * 0.88, r * 0.84, r * 0.22, CONCRETE, shade(CONCRETE, 0.14));
  return ring(p, x, t, r * 0.5, r * 0.44, r * 0.14, shade(CONCRETE, -0.08), shade(CONCRETE, 0.1));
}

/** The SkyPod at screen (x, y): a small glass ring under a pale cap. Returns the y of its top. */
export function drawSkyPod(p, x, y, r) {
  const t = ring(p, x, y, r * 0.8, r, r * 0.45, GLASS, shade(CONCRETE, 0.04));
  return ring(p, x, t, r * 0.82, r * 0.6, r * 0.3, CONCRETE, shade(CONCRETE, 0.14));
}

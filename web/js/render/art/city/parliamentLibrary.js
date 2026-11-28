// The Library of Parliament: a round sandstone chapter house ringed by buttresses under a tiered,
// conical copper roof with a lantern, behind the Centre Block.
import { css, shade } from "../../../color.js";
import { P, foot } from "./iso.js";

// a ground circle of radius r is an ellipse of radii r * KX, r * KY on screen (iso.js axes)
const KX = 1.2247, KY = 0.7071;

/** The library standing at screen (x, y); q is the hill's unit (hillExtent). */
export function drawLibrary(p, x, y, q) {
  const r = Math.max(q * 0.6, p.px(2)), wh = q * 0.5;
  p.shadow(foot(x, y, r * 0.8, r * 0.8), q * 1.4);
  const fins = buttressAngles(p);
  buttresses(p, x, y, r, wh, fins.filter((a) => Math.sin(a) < 0));
  let z = drum(p, x, y, r, r, wh, P.sandstone, 0);
  buttresses(p, x, y, r, wh, fins.filter((a) => Math.sin(a) >= 0));
  // three copper tiers, then the lantern and its spike
  z = drum(p, x, y - z, r, r * 0.74, q * 0.3, P.copper, z);
  z = drum(p, x, y - z, r * 0.74, r * 0.7, q * 0.14, shade(P.copper, -0.08), z);
  z = drum(p, x, y - z, r * 0.7, r * 0.3, q * 0.36, P.copper, z);
  z = drum(p, x, y - z, r * 0.3, r * 0.3, q * 0.12, P.sandstone, z);
  drum(p, x, y - z, r * 0.32, 0, q * 0.34, P.copper, z);
}

/** The buttress angles: 16 round the building, fewer when zoomed out. */
function buttressAngles(p) {
  const n = p.detail >= 1 ? 16 : 8;
  return Array.from({ length: n }, (_, k) => ((k + 0.5) * 2 * Math.PI) / n);
}

/**
 * A frustum from radius r0 at the bottom (screen y0) to r1 at height h, lit from the left; returns
 * z + h, the height reached.
 */
function drum(p, x, y0, r0, r1, h, col, z) {
  const g = p.g, top = y0 - h;
  const gr = g.createLinearGradient(x - r0 * KX, 0, x + r0 * KX, 0);
  gr.addColorStop(0, css(shade(col, 0.14)));
  gr.addColorStop(0.45, css(col));
  gr.addColorStop(1, css(shade(col, -0.38)));
  g.beginPath();
  g.ellipse(x, y0, r0 * KX, r0 * KY, 0, 0, Math.PI);
  if (r1 > 0) {
    g.lineTo(x - r1 * KX, top);
    g.ellipse(x, top, r1 * KX, r1 * KY, 0, Math.PI, 2 * Math.PI);
  } else {
    g.lineTo(x, top);
  }
  g.closePath();
  g.fillStyle = gr;
  g.fill();
  if (p.detail >= 1) {
    g.strokeStyle = "rgba(40,30,20,.35)";
    g.lineWidth = p.px(0.5);
    g.stroke();
  }
  if (r1 > 0) {
    g.beginPath();
    g.ellipse(x, top, r1 * KX, r1 * KY, 0, 0, Math.PI * 2);
    g.fillStyle = css(shade(col, 0.12));
    g.fill();
  }
  return z + h;
}

/** Buttresses: a pier out from the wall, sloping back to the wall near the eaves. */
function buttresses(p, x, y, r, wh, angles) {
  const g = p.g;
  for (const a of angles) {
    const c = Math.cos(a), s = Math.sin(a);
    const wall = [x + c * r * KX, y + s * r * KY];
    const out = [x + c * r * 1.3 * KX, y + s * r * 1.3 * KY];
    g.beginPath();
    g.moveTo(wall[0], wall[1] - wh * 0.9);
    g.lineTo(out[0], out[1] - wh * 0.35);
    g.lineTo(out[0], out[1]);
    g.lineTo(wall[0], wall[1]);
    g.closePath();
    g.fillStyle = css(shade(P.sandstone, -0.05 - 0.3 * (c + 1) / 2));
    g.fill();
    if (p.detail >= 1) {
      // a pinnacle on the pier
      g.beginPath();
      g.moveTo(out[0] - p.px(0.5), out[1] - wh * 0.35);
      g.lineTo(out[0], out[1] - wh * 0.62);
      g.lineTo(out[0] + p.px(0.5), out[1] - wh * 0.35);
      g.fillStyle = css(shade(P.copper, -0.15));
      g.fill();
    }
  }
}

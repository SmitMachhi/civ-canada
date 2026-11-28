// Small tree crowns, and soft lines of them along a path (hedgerows, windbreaks).
import { TAU, poly } from "./paint.js";

/**
 * A soft, continuous line of tree crowns along a polyline (hedgerow / windbreak), lit from the
 * upper left. cr = crown radius (in the caller's units); the line casts a shadow down-right.
 */
export function treeLine(g, pts, cr, px, r) {
  const stroke = (dx, dy, col, lw) => {
    g.beginPath();
    pts.forEach(([x, y], k) => (k ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.stroke();
  };
  stroke(cr * 0.9, cr * 0.6, "rgba(20,30,10,.25)", cr * 2.4);
  stroke(0, -cr * 0.5, "#2b4520", cr * 1.9);
  const crowns = crownSpots(pts, cr, r);
  for (const [x, y, rr] of crowns) {
    g.fillStyle = "#3a5e27";
    g.beginPath();
    g.arc(x, y - rr * 0.7, rr, 0, TAU);
    g.fill();
  }
  if (cr / px < 1.5) {
    return;
  }
  for (const [x, y, rr] of crowns) {
    g.fillStyle = "#6a9440";
    g.beginPath();
    g.arc(x - rr * 0.28, y - rr * 1.0, rr * 0.6, 0, TAU);
    g.fill();
  }
  if (cr / px < 3) {
    return;
  }
  g.fillStyle = "rgba(176,206,112,.7)";
  for (const [x, y, rr] of crowns) {
    g.beginPath();
    g.arc(x - rr * 0.42, y - rr * 1.15, rr * 0.26, 0, TAU);
    g.fill();
  }
}

// Overlapping crowns (spacing < radius) so the line reads as one soft mass with a bumpy top.
function crownSpots(pts, cr, r) {
  const crowns = [];
  let acc = 0;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
    const d = Math.hypot(x1 - x0, y1 - y0);
    for (; acc < d; acc += cr * (0.55 + r() * 0.35)) {
      const t = acc / d;
      const cx = x0 + (x1 - x0) * t + (r() - 0.5) * cr * 0.3;
      const cy = y0 + (y1 - y0) * t + (r() - 0.5) * cr * 0.3;
      crowns.push([cx, cy, cr * (0.8 + r() * 0.4)]);
    }
    acc -= d;
  }
  crowns.sort((p, q) => p[1] - q[1]);
  return crowns;
}

/**
 * A small tree crown with its base at (x, y), height ~s: a two-tone spire or a round lit ball,
 * outlined.
 */
export function crown(g, x, y, s, pal, conif, px) {
  if (conif) {
    const w2 = s * 0.42, tip = y - s * 1.45;
    poly(g, [[x, tip], [x + w2, y], [x - w2, y]]);
    g.strokeStyle = pal.deep;
    g.lineWidth = px * 1.4;
    g.stroke();
    const gr = g.createLinearGradient(x - w2, 0, x + w2, 0);
    gr.addColorStop(0, pal.light);
    gr.addColorStop(0.48, pal.mid);
    gr.addColorStop(0.52, pal.dark);
    gr.addColorStop(1, pal.deep);
    g.fillStyle = gr;
    g.fill();
    return;
  }
  const cr = s * 0.62, cy = y - cr * 0.9;
  g.beginPath();
  g.arc(x, cy, cr + px * 1.1, 0, TAU);
  g.fillStyle = pal.deep;
  g.fill();
  const gr = g.createRadialGradient(x - cr * 0.4, cy - cr * 0.45, cr * 0.05, x, cy, cr);
  gr.addColorStop(0, pal.hi);
  gr.addColorStop(0.45, pal.mid);
  gr.addColorStop(1, pal.dark);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, cy, cr, 0, TAU);
  g.fill();
}

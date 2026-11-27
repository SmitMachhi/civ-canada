// The rock of a mesa or butte: the banded cliff block, its shading and the flat caprock on top.
import { TAU, poly } from "./paint.js";

// Bedding of the cliff, top to bottom: a cream caprock, then rust and ochre sandstone.
const STRATA = [
  ["#efd3a2", "#a88a62"], ["#c8693c", "#7c3820"], ["#d8975a", "#8a5530"], ["#b9583a", "#6e301c"],
];

/** The ragged caprock edge: points along the top of the cliff. */
export function mesaLip({ tw, top, lean, xl, xr }, r) {
  const lip = [];
  for (let k = 0, n = Math.max(5, Math.round(tw * 30)); k <= n; k++) {
    const t = k / n, lx = xl + lean + (xr - xl - 2 * lean) * t;
    const notch = k > 0 && k < n && r() < 0.22 ? 0.012 + r() * 0.012 : (r() - 0.5) * 0.006;
    lip.push([lx, top + notch]);
  }
  return lip;
}

/**
 * Cliff block: lit front face and shaded side face, leaning in a little, banded by the strata.
 * Returns the block outline and the band positions (fractions of the cliff height).
 */
export function cliffFaces(g, { top, cliffB, lean, split, line, xl, xr }, lip, r) {
  const front = [
    [xl + lean, top], ...lip.filter(([lx]) => lx <= split), [split, top], [split + 0.004, cliffB],
    [xl - 0.004, cliffB],
  ];
  const side = [
    [split, top], ...lip.filter(([lx]) => lx > split), [xr - lean, top], [xr + 0.01, cliffB],
    [split + 0.004, cliffB],
  ];
  const block = new Path2D();
  const outline = [
    [xl + lean, top], ...lip, [xr - lean, top], [xr + 0.01, cliffB], [xl - 0.004, cliffB],
  ];
  outline.forEach(([qx, qy], k) => (k ? block.lineTo(qx, qy) : block.moveTo(qx, qy)));
  block.closePath();
  g.strokeStyle = "rgba(52,22,9,.8)";
  g.lineWidth = line * 1.3;
  g.stroke(block);
  // Strata: horizontal bands across both faces (lit colour on the front, shade colour on the side).
  const bands = [0, 0.2 + r() * 0.06, 0.46 + r() * 0.08, 0.74 + r() * 0.06, 1];
  for (let b = 0; b < 4; b++) {
    const y0 = top + (cliffB - top) * bands[b], y1 = top + (cliffB - top) * bands[b + 1] + 0.002;
    const [lit, shd] = STRATA[b];
    g.save();
    g.beginPath();
    g.rect(xl - 0.05, y0, xr - xl + 0.1, y1 - y0);
    g.clip();
    poly(g, front);
    g.fillStyle = lit;
    g.fill();
    poly(g, side);
    g.fillStyle = shd;
    g.fill();
    g.restore();
  }
  return { block, bands };
}

export function cliffShading(g, { top, cliffB, split, px, xl, xr }, block, bands, r) {
  g.save();
  g.clip(block);
  // soft vertical shading on the front (darker toward the corner), varnish streaks, a dark seam at
  // each bed
  const gr = g.createLinearGradient(xl, 0, split, 0);
  gr.addColorStop(0, "rgba(255,236,200,.12)");
  gr.addColorStop(1, "rgba(60,20,8,.18)");
  g.fillStyle = gr;
  g.fillRect(xl - 0.02, top - 0.03, split - xl + 0.02, cliffB - top + 0.04);
  g.lineWidth = Math.max(px, 0.006);
  for (let fx = xl + 0.012; fx < xr; fx += 0.02 + r() * 0.024) {
    g.strokeStyle = fx < split ? "rgba(92,36,14,.24)" : "rgba(30,10,4,.26)";
    g.beginPath();
    g.moveTo(fx, top + 0.015);
    g.lineTo(fx + (r() - 0.5) * 0.006, cliffB - r() * (cliffB - top) * 0.45);
    g.stroke();
  }
  for (let b = 1; b < 4; b++) {
    g.fillStyle = "rgba(50,18,6,.28)";
    const sy = top + (cliffB - top) * bands[b] - Math.max(px * 0.6, 0.003);
    g.fillRect(xl - 0.02, sy, xr - xl + 0.05, Math.max(px, 0.005));
  }
  g.restore();
  g.beginPath();
  g.moveTo(split, top);
  g.lineTo(split + 0.004, cliffB);
  g.strokeStyle = "rgba(255,226,186,.4)";
  g.lineWidth = Math.max(px, 0.006);
  g.stroke();
}

/** Flat caprock top seen from above, a lit lip along its front edge, a little juniper. */
export function paintCaprock(g, { x, tw, top, lean, split, d, line, px, upx, xl, xr }, lip, r) {
  const capTop = [
    [xl + lean, top], [xl + lean + d * 0.6, top - d * 0.8],
    [x - tw * 0.1, top - d + (r() - 0.5) * 0.01], [xr - lean - d * 0.4, top - d * 0.75],
    [xr - lean, top], ...lip.slice().reverse(),
  ];
  poly(g, capTop);
  const gr = g.createLinearGradient(xl, top - d, xr, top);
  gr.addColorStop(0, "#f3d2a0");
  gr.addColorStop(1, "#d2a06c");
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = "rgba(52,22,9,.7)";
  g.lineWidth = line;
  g.stroke();
  g.beginPath();
  lip.filter(([lx]) => lx <= split + 0.01).forEach(([lx, ly], k) => {
    if (k) g.lineTo(lx, ly);
    else g.moveTo(lx, ly);
  });
  g.strokeStyle = "rgba(255,240,210,.85)";
  g.lineWidth = Math.max(px * 1.1, 0.007);
  g.stroke();
  if (upx * tw > 16) {
    g.fillStyle = "#6f7a4c";
    for (let k = 0, n = Math.round(tw * 12); k < n; k++) {
      const jx = x - tw * 0.75 + r() * tw * 1.5, jy = top - d * (0.25 + r() * 0.55);
      g.beginPath();
      g.arc(jx, jy, Math.max(px * 1.1, 0.009), 0, TAU);
      g.fill();
    }
  }
}

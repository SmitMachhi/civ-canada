// Mesas and buttes of canyon country: banded table rocks with talus slopes.
import { rng } from "../sprites.js";
import { TAU, poly, softShadow } from "./paint.js";
import { cliffFaces, cliffShading, mesaLip, paintCaprock } from "./mesaCliff.js";

/**
 * Colorado Plateau tablelands. "mesa": a broad table (sometimes with a butte standing off it);
 * "butte": a narrow tower. Both: a flat caprock top, sheer cliffs (lit front face, shaded side
 * face, vertical fluting, a dark caprock lip) standing on a concave talus skirt that fans out onto
 * the ground.
 */
export function paintMesa(g, upx, v, kind) {
  const r = rng(v * 331 + kind.length * 17 + 5);
  const px = 1 / upx;
  const butte = kind === "butte";
  const forms = butte
    ? [{ x: (r() - 0.5) * 0.08, tw: 0.1 + r() * 0.04, h: 0.6 + r() * 0.1, y: 0 }]
    : v % 2
      ? [
        { x: -0.16, tw: 0.27 + r() * 0.07, h: 0.5 + r() * 0.08, y: 0 },
        { x: 0.56, tw: 0.075 + r() * 0.03, h: 0.52 + r() * 0.08, y: 0.07 },
      ]
      : [{ x: (r() - 0.5) * 0.1, tw: 0.3 + r() * 0.08, h: 0.5 + r() * 0.08, y: 0 }];
  softShadow(g, 0.26, 0.05, butte ? 0.42 : 0.72, 0.15, 0.42);
  for (const f of forms) paintTable(g, f, r, px, upx);
}

/**
 * A mesa or butte standing on its base line (0 = ground): a sheer banded cliff on top of a broad
 * sloping talus apron, a flat caprock with a ragged lip, lit from the upper left (front face lit,
 * right face in shade).
 */
function paintTable(g, { x, tw, h, y: by }, r, px, upx) {
  // the cliff is the upper half; the talus apron is the lower
  const top = by - h, cliffB = by - h * 0.48;
  const out = 0.08 + h * 0.42; // how far the apron fans out beyond the cliff foot
  const lean = Math.min(0.02, tw * 0.08); // cliffs lean in slightly toward the top
  const split = x + tw * 0.38; // corner between the lit front and the shaded side
  const d = Math.min(0.055, tw * 0.28); // depth of the flat top seen from above
  const line = Math.max(px * 1.4, 0.009);
  const m = {
    x, tw, h, by, top, cliffB, out, lean, split, d, line, px, upx, xl: x - tw, xr: x + tw,
  };
  paintTalus(g, m, r);
  const lip = mesaLip(m, r);
  const { block, bands } = cliffFaces(g, m, lip, r);
  cliffShading(g, m, block, bands, r);
  paintCaprock(g, m, lip, r);
}

/** Talus apron: a concave skirt from the cliff foot out onto the plain. */
function paintTalus(g, { x, tw, h, by, cliffB, out, split, px, upx }, r) {
  const talus = new Path2D();
  const mid = cliffB + (by - cliffB) * 0.55;
  talus.moveTo(x - tw - 0.004, cliffB - 0.008);
  talus.bezierCurveTo(x - tw - out * 0.25, mid, x - tw - out * 0.6, by - 0.004, x - tw - out, by);
  talus.lineTo(x + tw + out * 1.2, by);
  talus.bezierCurveTo(
      x + tw + out * 0.7, by - 0.004, x + tw + out * 0.3, mid, x + tw + 0.01, cliffB - 0.008);
  talus.closePath();
  const gr = g.createLinearGradient(0, cliffB, 0, by);
  gr.addColorStop(0, "#a85f3a");
  gr.addColorStop(0.6, "#c48a5c");
  gr.addColorStop(1, "rgba(206,160,112,.0)");
  g.fillStyle = gr;
  g.fill(talus);
  g.save();
  g.clip(talus);
  // shade on the right of the apron, gullies and scree streaks fanning down it
  poly(g, [
    [split, cliffB - 0.02], [x + tw + out * 0.5, by + 0.02],
    [x + tw + out * 2, by + 0.02], [x + tw + 0.3, cliffB - 0.02],
  ]);
  g.fillStyle = "rgba(78,32,14,.32)";
  g.fill();
  g.lineWidth = Math.max(px, 0.006);
  for (let k = 0, n = Math.round(tw * 26) + 4; k < n; k++) {
    const sx = x - tw + ((k + 0.5) / n) * tw * 2, ex = sx + (sx - x) * 0.9 + (r() - 0.5) * 0.04;
    g.strokeStyle = k % 2 ? "rgba(80,34,14,.28)" : "rgba(255,228,184,.2)";
    g.beginPath();
    g.moveTo(sx, cliffB);
    g.quadraticCurveTo(sx + (sx - x) * 0.2, (cliffB + by) / 2, ex, by - 0.01);
    g.stroke();
  }
  if (upx * h > 20) talusBoulders(g, x, tw, by, cliffB, out, px, r);
  g.restore();
}

function talusBoulders(g, x, tw, by, cliffB, out, px, r) {
  for (let k = 0; k < 12; k++) {
    const t = r(), bx = x - tw - out * 0.5 + t * (tw * 2 + out * 1.4);
    const byy = cliffB + (by - cliffB) * (0.25 + r() * 0.65);
    const br = Math.max(px * 1.1, 0.006 + r() * 0.008);
    g.fillStyle = "rgba(60,26,10,.5)";
    g.beginPath();
    g.arc(bx + br * 0.4, byy + br * 0.3, br, 0, TAU);
    g.fill();
    g.fillStyle = "#d9aa7c";
    g.beginPath();
    g.arc(bx, byy, br, 0, TAU);
    g.fill();
  }
}

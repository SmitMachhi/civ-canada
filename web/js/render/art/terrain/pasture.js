// Pasture ground: patches of mown and grazed grass, a hedgerow and a fence, hay bales or cattle,
// feathered out toward the hex edge.
import { rng } from "../sprites.js";
import { treeLine } from "./crowns.js";
import { TAU, hexClip, poly, softShadow } from "./paint.js";

export function paintPasture(g, upx, v) {
  const r = rng(v * 389 + 17);
  const px = 1 / upx;
  hexClip(g, 0.94);
  const greens = [
    "rgba(176,204,104,.5)", "rgba(138,176,82,.5)", "rgba(196,210,120,.45)", "rgba(120,160,72,.45)",
  ];
  g.fillStyle = greens[v % 4];
  g.fillRect(-1, -1.1, 2, 2.2);
  const lines = [];
  for (let k = 0; k < 2; k++) {
    const a = r() * Math.PI, ox = (r() - 0.5) * 0.5, oy = (r() - 0.5) * 0.5;
    lines.push({ a, ox, oy, dx: Math.cos(a), dy: Math.sin(a) });
  }
  // Half-plane patches in other greens, one of them mown in stripes.
  lines.forEach((L, k) => pasturePatch(g, L, k, greens[(v + k + 1) % 4]));
  pastureBounds(g, lines, r, px, upx);
  pastureStock(g, upx, v, r, px);
  // Feather the patch out toward the hex edge, so neighbouring pastures blend instead of showing
  // the grid.
  g.globalCompositeOperation = "destination-in";
  const fe = g.createRadialGradient(0, 0, 0.5, 0, 0, 0.98);
  fe.addColorStop(0, "rgba(0,0,0,1)");
  fe.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = fe;
  g.fillRect(-1, -1.1, 2, 2.2);
  g.globalCompositeOperation = "source-over";
}

function pasturePatch(g, L, k, fill) {
  const nx = -L.dy, ny = L.dx;
  poly(g, [
    [L.ox - L.dx * 3, L.oy - L.dy * 3], [L.ox + L.dx * 3, L.oy + L.dy * 3],
    [L.ox + L.dx * 3 + nx * 3, L.oy + L.dy * 3 + ny * 3],
    [L.ox - L.dx * 3 + nx * 3, L.oy - L.dy * 3 + ny * 3],
  ]);
  g.fillStyle = fill;
  g.fill();
  if (k !== 0) return;
  g.save();
  g.clip();
  g.strokeStyle = "rgba(255,255,220,.1)";
  g.lineWidth = 0.05;
  for (let t = -1.4; t < 1.4; t += 0.1) {
    g.beginPath();
    g.moveTo(L.ox + nx * t - L.dx * 2, L.oy + ny * t - L.dy * 2);
    g.lineTo(L.ox + nx * t + L.dx * 2, L.oy + ny * t + L.dy * 2);
    g.stroke();
  }
  g.restore();
}

/** A hedgerow (a soft continuous tree line) along the first line, a fence along the second. */
function pastureBounds(g, lines, r, px, upx) {
  const along = (L, step, fn) => {
    for (let t = -1.2; t <= 1.2; t += step) {
      const x = L.ox + L.dx * t, y = L.oy + L.dy * t;
      if (Math.hypot(x, y * 1.1) < 0.84) fn(x, y);
    }
  };
  const hedge = [];
  along(lines[0], 0.04, (x, y) => hedge.push([x, y]));
  if (hedge.length > 2) treeLine(g, hedge, 0.032, px, r);
  if (upx <= 28) return;
  const L = lines[1];
  g.strokeStyle = "rgba(110,80,45,.75)";
  g.lineWidth = Math.max(px, 0.007);
  g.beginPath();
  g.moveTo(L.ox - L.dx * 1.2, L.oy - L.dy * 1.2 - 0.025);
  g.lineTo(L.ox + L.dx * 1.2, L.oy + L.dy * 1.2 - 0.025);
  g.stroke();
  along(L, 0.08, (x, y) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 0.04);
    g.stroke();
  });
}

/** Hay bales or a few grazing cattle. */
function pastureStock(g, upx, v, r, px) {
  const pts = [];
  for (let k = 0; k < 4; k++) pts.push([(r() - 0.5) * 1.0, (r() - 0.5) * 0.9]);
  pts.sort((p, q) => p[1] - q[1]);
  for (const [x, y] of pts) {
    if (v % 2) {
      softShadow(g, x + 0.03, y + 0.005, 0.05, 0.015, 0.3);
      g.beginPath();
      g.arc(x, y - 0.025, 0.028, 0, TAU);
      g.fillStyle = "#d9c27c";
      g.fill();
      g.strokeStyle = "rgba(120,90,40,.7)";
      g.lineWidth = Math.max(px, 0.005);
      g.stroke();
      g.beginPath();
      g.arc(x, y - 0.025, 0.013, 0, TAU);
      g.stroke();
    } else if (upx > 36) {
      const c = ["#f2ede2", "#3b2f25", "#8a5a34", "#2a2420"][Math.floor(r() * 4)];
      softShadow(g, x + 0.02, y + 0.004, 0.04, 0.012, 0.3);
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y - 0.018, 0.03, 0.016, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.ellipse(x - 0.032, y - 0.026, 0.011, 0.009, 0, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(20,15,10,.6)";
      g.lineWidth = px * 0.8;
      g.stroke();
    }
  }
}

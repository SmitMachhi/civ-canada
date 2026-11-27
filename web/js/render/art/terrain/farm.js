// Farm stamps: farmsteads (barn, silo, house) and centre-pivot circles.
import { rng } from "../sprites.js";
import { TAU, poly, softShadow } from "./paint.js";
import { DECID, decidTree } from "./trees.js";

/** The silo behind the barn. */
function paintSilo(g, px) {
  const sx = -0.2, sw = 0.055, sh = 0.24;
  const gr = g.createLinearGradient(sx - sw, 0, sx + sw, 0);
  gr.addColorStop(0, "#f2f0e8");
  gr.addColorStop(0.5, "#c9c7bd");
  gr.addColorStop(1, "#86857e");
  g.fillStyle = gr;
  g.fillRect(sx - sw, -0.02 - sh, sw * 2, sh);
  g.beginPath();
  g.ellipse(sx, -0.02 - sh, sw, sw * 0.9, 0, Math.PI, 0);
  g.fillStyle = "#9aa7b3";
  g.fill();
  g.strokeStyle = "rgba(40,40,40,.6)";
  g.lineWidth = px;
  g.strokeRect(sx - sw, -0.02 - sh, sw * 2, sh);
}

export function paintBarn(g, upx, v) {
  const px = 1 / upx;
  const roofs = ["#4b4a4f", "#5a3b2e", "#3f4b57", "#6b6a66"];
  softShadow(g, 0.1, 0.01, 0.28, 0.07, 0.34);
  paintSilo(g, px);
  // Barn: gable end facing the viewer (lit), long side going back to the right (shade), roof on
  // top.
  const d = [0.15, -0.06];
  const A = [-0.13, 0], B = [0.03, 0], Cc = [0.03, -0.12], P = [-0.05, -0.2], D = [-0.13, -0.12];
  const add = (p) => [p[0] + d[0], p[1] + d[1]];
  const outline = (pts) => {
    poly(g, pts);
    g.strokeStyle = "rgba(30,14,8,.85)";
    g.lineWidth = px * 1.6;
    g.stroke();
  };
  outline([B, add(B), add(Cc), Cc]);
  g.fillStyle = "#7e2a1f";
  g.fill();
  outline([Cc, P, add(P), add(Cc)]);
  g.fillStyle = roofs[v % roofs.length];
  g.fill();
  const gr = g.createLinearGradient(-0.13, -0.2, 0.03, 0);
  gr.addColorStop(0, "#d0563c");
  gr.addColorStop(1, "#a63a28");
  outline([A, B, Cc, P, D]);
  g.fillStyle = gr;
  g.fill();
  if (upx > 40) {
    g.strokeStyle = "rgba(255,245,230,.85)";
    g.lineWidth = Math.max(px, 0.008);
    g.strokeRect(-0.085, -0.075, 0.07, 0.075);
    g.beginPath();
    g.moveTo(-0.085, -0.075); g.lineTo(-0.015, 0);
    g.moveTo(-0.015, -0.075); g.lineTo(-0.085, 0);
    g.moveTo(D[0], D[1]); g.lineTo(P[0], P[1]); g.lineTo(Cc[0], Cc[1]);
    g.stroke();
  }
  decidTree(g, 0.22, 0.03, 0.2, DECID[v % 3], px);
}

/**
 * A centre-pivot circle (High Plains irrigation) laid over the field patchwork: a green or
 * ripening disc with wheel tracks and the sprinkler arm, a soft dark rim where it meets the
 * surrounding dry corners.
 */
export function paintPivot(g, upx, v) {
  const r = rng(v * 557 + 19);
  const px = 1 / upx;
  const pr = 0.3;
  const ripe = v % 3 === 2;
  g.beginPath();
  g.arc(0.012, 0.012, pr + Math.max(px, 0.008), 0, TAU);
  g.fillStyle = "rgba(60,48,20,.35)";
  g.fill();
  const gr = g.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.05, 0, 0, pr);
  gr.addColorStop(0, ripe ? "#e6cd72" : "#a8cc5e");
  gr.addColorStop(1, ripe ? "#c19c45" : "#5f8f35");
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, pr, 0, TAU);
  g.fill();
  if (upx * pr > 10) {
    g.strokeStyle = ripe ? "rgba(110,80,20,.3)" : "rgba(30,60,10,.3)";
    g.lineWidth = Math.max(px, 0.005);
    for (const f of [0.3, 0.52, 0.74, 0.92]) {
      g.beginPath();
      g.arc(0, 0, pr * f, 0, TAU);
      g.stroke();
    }
    const a = r() * TAU;
    g.strokeStyle = "rgba(245,245,235,.75)";
    g.lineWidth = Math.max(px * 1.2, 0.007);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * pr, Math.sin(a) * pr);
    g.stroke();
  }
  g.strokeStyle = "rgba(255,250,215,.3)";
  g.lineWidth = Math.max(px, 0.006);
  g.beginPath();
  g.arc(0, 0, pr, Math.PI * 0.9, Math.PI * 1.6);
  g.stroke();
}

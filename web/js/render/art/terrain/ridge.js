// The forest ridge stamp: a wooded ridge line with crowns along its crest.
import { css } from "../../../color.js";
import { rng } from "../sprites.js";
import { crown } from "./crowns.js";
import { C, TAU, softShadow } from "./paint.js";
import { CONIF, DECID } from "./trees.js";
import { RIDGE_ANG } from "./woodedHills.js";

/**
 * A long, low, tree-crowned ridge centred on its base line at (0, 0), running along RIDGE_ANG[ai]
 * (R units, about 1.7 R long). The face toward the viewer grades from a lit crest to a dark foot
 * with a clear shadow line along the base; crowns of trees stand along the crest. arg = "kind|angle
 * index|density" (kind: decid / conif / mixed; density: d dense, s sparse).
 */
export function paintRidge(g, upx, v, arg) {
  const [kind, ais, dens] = arg.split("|");
  const ai = +ais, ang = RIDGE_ANG[ai];
  const r = rng(v * 4241 + ai * 71 + kind.length * 13 + (dens === "d" ? 5 : 0) + 1);
  const px = 1 / upx;
  const pal = kind === "conif" ? CONIF[v % 2] : DECID[v % 3];
  const R = ridgeShape(ang, r);
  const face = ridgeFace(g, R, pal, px);
  g.save();
  g.clip(face);
  ridgeTexture(g, R, pal, dens, r, px, upx);
  g.restore();
  // Lit crest line (upper-left edge) and the shadow line along the foot.
  const { crest, foot, N } = R;
  g.beginPath();
  for (let k = 1; k <= Math.round(N * 0.75); k++) {
    (k > 1 ? g.lineTo : g.moveTo).call(g, crest[k][0], crest[k][1]);
  }
  g.strokeStyle = css(C(pal.hi), 0.85);
  g.lineWidth = Math.max(px * 1.5, 0.012);
  g.stroke();
  g.beginPath();
  foot.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = "rgba(12,20,8,.6)";
  g.lineWidth = Math.max(px * 1.5, 0.012);
  g.stroke();
  ridgeCrowns(g, R, kind, dens, r, px);
}

/** The ridge's crest and foot lines and its height envelope along its length. */
function ridgeShape(ang, r) {
  // n: toward the viewer (down the screen)
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  const L = 0.82 + r() * 0.1, H = 0.2 + r() * 0.07, wf = 0.17 + r() * 0.04;
  const k1 = 5 + r() * 4, p1 = r() * TAU, k2 = 11 + r() * 5, p2 = r() * TAU;
  const N = 30, crest = [], foot = [], envs = [];
  for (let k = 0; k <= N; k++) {
    const t = -1 + (2 * k) / N, env = Math.pow(1 - t * t, 0.55);
    const prof = env * (1 + 0.13 * Math.sin(t * k1 + p1) + 0.06 * Math.sin(t * k2 + p2));
    const bx = ux * t * L, by = uy * t * L, fw = wf * (0.35 + 0.65 * env);
    crest.push([bx, by - H * prof]);
    foot.push([bx + nx * fw, by + ny * fw]);
    envs.push(env);
  }
  return { ang, ux, uy, nx, ny, L, H, wf, N, crest, foot, envs };
}

/** Cast shadow, outline and graded face of the ridge. Returns the face path. */
function ridgeFace(g, { ang, ux, uy, nx, ny, L, H, wf, N, crest, foot }, pal, px) {
  // Cast shadow down-right of the whole ridge.
  g.save();
  g.translate(nx * wf * 0.9 + 0.06, ny * wf * 0.9 + 0.02);
  g.rotate(ang);
  softShadow(g, 0, 0, L * 1.05, wf * 0.95, 0.42);
  g.restore();
  const face = new Path2D();
  crest.forEach(([x, y], k) => (k ? face.lineTo(x, y) : face.moveTo(x, y)));
  for (let k = N; k >= 0; k--) {
    face.lineTo(foot[k][0], foot[k][1]);
  }
  face.closePath();
  g.strokeStyle = css(C(pal.deep), 0.85);
  g.lineWidth = px * 2.2;
  g.stroke(face);
  const gr = g.createLinearGradient(0, -H, nx * wf, ny * wf);
  gr.addColorStop(0, pal.light);
  gr.addColorStop(0.35, pal.mid);
  gr.addColorStop(0.75, pal.dark);
  gr.addColorStop(1, pal.deep);
  g.fillStyle = gr;
  g.fill(face);
  return face;
}

/** Inside the face: end-to-end light, canopy dabs with lit tops, a few gullies running down. */
function ridgeTexture(g, { ux, uy, L, N, crest, foot }, pal, dens, r, px, upx) {
  // Light from the upper left: the western end brighter, the eastern end cooler.
  const gr = g.createLinearGradient(-ux * L, -uy * L, ux * L, uy * L);
  gr.addColorStop(0, "rgba(255,240,190,.2)");
  gr.addColorStop(0.5, "rgba(255,240,190,0)");
  gr.addColorStop(1, "rgba(10,20,40,.22)");
  g.fillStyle = gr;
  g.fillRect(-1.3, -1.1, 2.6, 2.3);
  const dabs = Math.round((dens === "d" ? 90 : 55) * Math.min(1, upx / 40));
  for (let k = 0; k < dabs; k++) {
    const q = Math.floor(r() * N), s = 0.12 + r() * 0.85;
    const cx = crest[q][0] + (foot[q][0] - crest[q][0]) * s;
    const cy = crest[q][1] + (foot[q][1] - crest[q][1]) * s;
    const br = Math.max(px * 1.2, 0.02 + r() * 0.015);
    g.fillStyle = css(C(pal.deep), 0.45);
    g.beginPath();
    g.arc(cx + br * 0.3, cy + br * 0.3, br, 0, TAU);
    g.fill();
    g.fillStyle = css(C(pal.light), 0.4);
    g.beginPath();
    g.arc(cx - br * 0.3, cy - br * 0.35, br * 0.6, 0, TAU);
    g.fill();
  }
  g.strokeStyle = css(C(pal.deep), 0.35);
  g.lineWidth = Math.max(px, 0.01);
  for (let k = 0; k < 4; k++) {
    const q = 4 + Math.floor(r() * (N - 8));
    const [cx, cy] = crest[q], [fx, fy] = foot[q];
    g.beginPath();
    g.moveTo(cx, cy + 0.02);
    g.quadraticCurveTo(cx + 0.03, (cy + fy) / 2, fx + 0.02, fy);
    g.stroke();
  }
}

/** Crowns along the crest, back to front. */
function ridgeCrowns(g, { N, crest, envs }, kind, dens, r, px) {
  const step = dens === "d" ? 0.07 : 0.11;
  const crowns = [];
  for (let t = -0.94; t <= 0.94; t += step * (0.75 + r() * 0.5)) {
    const q = Math.round(((t + 1) / 2) * N), env = envs[q];
    if (env < 0.3 && r() < 0.5) {
      continue;
    }
    const conif = kind === "conif" || (kind === "mixed" && r() < 0.5);
    crowns.push({
      x: crest[q][0] + (r() - 0.5) * 0.02, y: crest[q][1] + 0.012 + r() * 0.025,
      s: (0.055 + r() * 0.028) * (0.6 + 0.4 * env), conif,
      pal: conif ? CONIF[Math.floor(r() * CONIF.length)]
        : DECID[Math.floor(r() * (kind === "mixed" ? 5 : 4))],
    });
  }
  crowns.sort((p, q) => p.y - q.y);
  for (const c of crowns) {
    crown(g, c.x, c.y, c.s, c.pal, c.conif, px);
  }
}

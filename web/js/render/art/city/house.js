// A gabled house body and a small tree, shared by city tiles and the suburban fringe.
import { css, shade } from "../../../color.js";
import { P, fillPoly, poly, up } from "./iso.js";

/**
 * A gabled house body on footprint F: walls of height hw, roof rise hr; ridge along A (along = 0)
 * or B (1).
 */
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

export function gable(g, F, hw, hr, wall, roof, along, lineW) {
  const [N, E, S, W] = F;
  const [Nt, Et, St, Wt] = F.map((p) => up(p, hw));
  const lit = css(wall), dark = css(shade(wall, -0.32));
  fillPoly(g, [W, S, St, Wt], lit);
  fillPoly(g, [S, E, Et, St], dark);
  const rLit = css(shade(roof, 0.14)), rDark = css(shade(roof, -0.28));
  const rBack = css(shade(roof, 0.26));
  let r0, r1;
  if (along === 0) {
    r0 = up(mid(Nt, Wt), hr);
    r1 = up(mid(Et, St), hr);
    fillPoly(g, [Nt, Et, r1, r0], rBack); // back slope (faces NE, catches the light from above)
    fillPoly(g, [St, Et, r1], dark); // gable end on the SE face
    fillPoly(g, [Wt, St, r1, r0], rLit); // front slope
  } else {
    r0 = up(mid(Nt, Et), hr);
    r1 = up(mid(Wt, St), hr);
    fillPoly(g, [Wt, St, r1], lit); // gable end on the SW face
    fillPoly(g, [Nt, Wt, r1, r0], rBack);
    fillPoly(g, [Et, St, r1, r0], rDark);
  }
  if (lineW) {
    g.beginPath();
    g.moveTo(r0[0], r0[1]);
    g.lineTo(r1[0], r1[1]);
    g.strokeStyle = css(shade(roof, 0.45), 0.8);
    g.lineWidth = lineW;
    g.stroke();
  }
  if (lineW) {
    g.beginPath();
    poly(g, [W, Wt, Nt, Et, E, S]);
    g.strokeStyle = "rgba(40,28,18,.35)";
    g.lineWidth = lineW;
    g.stroke();
  }
}

/**
 * A round deciduous tree (trunk, dark underside, mid canopy, lit crown) or a two-tier conifer; base
 * at (x, y).
 */
export function treeShape(g, x, y, r, conifer, shadowToo = true) {
  if (shadowToo) {
    g.beginPath();
    g.ellipse(x + r * 0.6, y + r * 0.1, r * 1.05, r * 0.5, 0, 0, Math.PI * 2);
    g.fillStyle = "rgba(20,30,10,.26)";
    g.fill();
  }
  if (conifer) {
    for (const [t, w0] of [[0, 0.85], [0.7, 0.62]]) {
      const yb = y - r * (0.1 + t), yt = yb - r * 1.5;
      g.beginPath();
      g.moveTo(x, yt);
      g.lineTo(x + r * w0, yb);
      g.lineTo(x - r * w0, yb);
      g.closePath();
      g.fillStyle = css(P.conifer);
      g.fill();
      g.beginPath();
      g.moveTo(x, yt);
      g.lineTo(x - r * w0, yb);
      g.lineTo(x - r * w0 * 0.1, yb);
      g.closePath();
      g.fillStyle = css(shade(P.conifer, 0.2));
      g.fill();
    }
    return;
  }
  g.beginPath();
  g.arc(x + r * 0.12, y - r * 0.62, r, 0, Math.PI * 2);
  g.fillStyle = css(P.tree);
  g.fill();
  g.beginPath();
  g.arc(x - r * 0.08, y - r * 0.78, r * 0.82, 0, Math.PI * 2);
  g.fillStyle = css(P.treeMid);
  g.fill();
  g.beginPath();
  g.arc(x - r * 0.34, y - r * 1.02, r * 0.42, 0, Math.PI * 2);
  g.fillStyle = css(P.treeLit);
  g.fill();
}

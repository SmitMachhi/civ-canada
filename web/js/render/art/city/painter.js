// The tile painter: draws in km around the hex centre (0, 0); `px(n)` converts css px to km.
import { css, shade } from "../../../color.js";
import { gable, treeShape } from "./house.js";
import { fillPoly, foot, poly, shadowOf, up } from "./iso.js";

export class Painter {
  constructor(g, R, sCss, dev, detail, accent) {
    this.g = g;
    this.R = R;
    this.s = sCss; // css px per km (bucketed)
    this.dev = dev; // device px per km of the target (for shadowBlur)
    this.detail = detail; // 0 mid, 1 near, 2 close
    this.accent = accent;
    this.shadows = new Path2D();
  }
  px(n) {
    return n / this.s;
  }
  /** Ground shadow of a box (cast to the lower right). */
  shadow(F, h) {
    poly(this.shadows, shadowOf(F, h));
  }
  /** A box on footprint F (from foot()), from height z0 to z0 + h. Colours: base [r,g,b]. */
  box(F, z0, h, base, { glass = false, outline = true, top = null } = {}) {
    const g = this.g;
    const [N, E, S, W] = F.map((p) => up(p, z0));
    const [Nt, Et, St, Wt] = [N, E, S, W].map((p) => up(p, h));
    const lit = base, dark = shade(base, glass ? -0.38 : -0.34), topC = top || shade(base, 0.2);
    // South-west face (half lit) and south-east face (shaded), with a gentle vertical gradient on
    // taller boxes.
    if (h > this.px(6)) {
      const gr = g.createLinearGradient(0, Wt[1], 0, W[1]);
      gr.addColorStop(0, css(shade(lit, glass ? 0.16 : 0.06)));
      gr.addColorStop(1, css(shade(lit, -0.14)));
      fillPoly(g, [W, S, St, Wt], gr);
      const gd = g.createLinearGradient(0, Et[1], 0, E[1]);
      gd.addColorStop(0, css(shade(dark, 0.08)));
      gd.addColorStop(1, css(shade(dark, -0.18)));
      fillPoly(g, [S, E, Et, St], gd);
    } else {
      fillPoly(g, [W, S, St, Wt], css(lit));
      fillPoly(g, [S, E, Et, St], css(dark));
    }
    fillPoly(g, [Nt, Et, St, Wt], css(topC));
    if (outline && this.detail >= 1) {
      g.lineJoin = "round";
      // crisp lit edges: the front vertical edge and the top's front edges
      g.beginPath();
      g.moveTo(Wt[0], Wt[1]);
      g.lineTo(St[0], St[1]);
      g.lineTo(Et[0], Et[1]);
      g.moveTo(St[0], St[1]);
      g.lineTo(S[0], S[1]);
      g.strokeStyle = "rgba(255,250,235,.35)";
      g.lineWidth = this.px(0.6);
      g.stroke();
      g.beginPath();
      poly(g, [W, Wt, Nt, Et, E, S]);
      g.strokeStyle = "rgba(28,22,16,.45)";
      g.lineWidth = this.px(0.6);
      g.stroke();
    }
    return { N: Nt, E: Et, S: St, W: Wt, base: [N, E, S, W] };
  }
  /** Rows of windows on both visible faces of a box placed with box(). */
  windows(F, z0, h, glass) {
    if (this.detail < 2) {
      return;
    }
    const g = this.g;
    const floor = Math.max(this.px(3.2), this.R * 0.022);
    const nf = Math.floor((h - floor * 0.6) / floor);
    if (nf < 1) {
      return;
    }
    const [, E, S, W] = F.map((p) => up(p, z0));
    const faces = [
      [W, S, glass ? "rgba(225,240,250,.42)" : "rgba(70,78,92,.55)"],
      [S, E, glass ? "rgba(160,200,230,.22)" : "rgba(30,34,44,.5)"],
    ];
    for (const [a, b, style] of faces) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nCol = Math.max(1, Math.floor(len / this.px(3)));
      const path = new Path2D();
      for (let f = 0; f < nf; f++) {
        const z = floor * (f + 0.45), zh = floor * 0.45;
        for (let c = 0; c < nCol; c++) {
          const t0 = (c + 0.22) / nCol, t1 = (c + 0.78) / nCol;
          const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0 - z];
          const p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1 - z];
          poly(path, [p0, p1, [p1[0], p1[1] - zh], [p0[0], p0[1] - zh]]);
        }
      }
      g.fillStyle = style;
      g.fill(path);
    }
  }
  /** A small house with a gable roof; `along` = 0 ridge along A, 1 along B. */
  house(x, y, a, b, wall, roof, along) {
    const hw = Math.max(this.R * 0.03, this.px(2)), hr = Math.max(this.R * 0.026, this.px(1.6));
    const F = foot(x, y, a, b);
    gable(this.g, F, hw, hr, wall, roof, along, this.detail >= 1 ? this.px(0.5) : 0);
    this.shadow(F, hw + hr * 0.6);
  }
  tree(x, y, r, conifer = false) {
    treeShape(this.g, x, y, r, conifer);
  }
  /** Feathered fill: a soft dark halo of `blur` km around path P, then P itself. */
  feather(P, style, blur, haloStyle) {
    const g = this.g;
    g.save();
    g.shadowColor = haloStyle;
    g.shadowBlur = Math.max(1, blur * this.dev);
    g.fillStyle = style;
    g.fill(P);
    g.restore();
  }
}

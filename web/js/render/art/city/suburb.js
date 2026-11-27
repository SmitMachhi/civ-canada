// Suburban fringe sprites for terrain.js urban cells: the ground (lawn, roads, amenity ground)
// and the buildings (houses, trees, a strip mall or a school).
import { css, shade } from "../../../color.js";
import { rng } from "../sprites.js";
import { gable, treeShape } from "./house.js";
import { fillPoly, foot, hexPath, iso, poly, shadowOf, up } from "./iso.js";
import { suburbPlan } from "./suburbPlan.js";

function paintSuburbGround(g, upx, v, kind) {
  const plan = suburbPlan(v, kind === "small");
  const px = 1 / upx;
  const small = kind === "small";
  g.save();
  hexPath(g, 0, 0, 1, small ? 0.92 : 1.01);
  g.clip();
  // Lawn over the cell (edge to edge, so neighbouring suburbs merge instead of showing a hex
  // mosaic) with a feathered edge, then soft tone variation.
  g.save();
  g.shadowColor = css(plan.lawn, 0.85);
  g.shadowBlur = Math.max(1, 0.07 * upx);
  hexPath(g, 0, 0, 1, small ? plan.lim + 0.05 : 0.97);
  g.fillStyle = css(plan.lawn, 0.9);
  g.fill();
  g.restore();
  const rr = rng(v * 131 + 7);
  for (let k = 0; k < 5; k++) {
    const mx = (rr() - 0.5) * 1.3 * plan.lim, my = (rr() - 0.5) * 1.3 * plan.lim;
    const mr = 0.18 + rr() * 0.2;
    const mg = g.createRadialGradient(mx, my, 0, mx, my, mr);
    const c = k % 2 ? "40,64,22" : "232,238,190";
    mg.addColorStop(0, `rgba(${c},.13)`);
    mg.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = mg;
    g.fillRect(mx - mr, my - mr, 2 * mr, 2 * mr);
  }
  if (plan.amenity) {
    amenityGround(g, plan.amenity, px, upx);
  }
  suburbRoads(g, plan, px);
  g.restore();
}

/** Amenity ground: a parking lot with stalls, or a playing field with a track. */
function amenityGround(g, am, px, upx) {
  if (am.kind === "mall") {
    const F = foot(am.x, am.y + 0.035, am.a + 0.05, am.b + 0.06);
    fillPoly(g, F, "rgba(118,116,110,.92)");
    if (upx > 50) {
      g.beginPath();
      const [N, E, S, W] = F;
      for (let q = 1; q < 8; q++) {
        const t = q / 8;
        const x = W[0] + (S[0] - W[0]) * t, y = W[1] + (S[1] - W[1]) * t;
        g.moveTo(x, y);
        g.lineTo(x + (N[0] - W[0]) * 0.35, y + (N[1] - W[1]) * 0.35);
      }
      g.strokeStyle = "rgba(235,232,220,.55)";
      g.lineWidth = px;
      g.stroke();
    }
  } else {
    const [ox, oy] = iso(0, am.b + 0.09);
    const F = foot(am.x + ox, am.y + oy, am.a + 0.02, 0.075);
    fillPoly(g, F, "rgba(132,178,88,.95)");
    const cx = am.x + ox, cy = am.y + oy;
    g.beginPath();
    g.ellipse(cx, cy, 0.09, 0.045, 0, 0, Math.PI * 2);
    g.strokeStyle = "rgba(196,110,84,.8)";
    g.lineWidth = Math.max(px * 1.2, 0.012);
    g.stroke();
    fillPoly(g, foot(am.x, am.y, am.a + 0.03, am.b + 0.03), "rgba(150,146,136,.85)");
  }
}

/** The plan's roads: a dark casing, then the light surface; cul-de-sac bulbs as discs. */
function suburbRoads(g, plan, px) {
  g.lineCap = "round";
  g.lineJoin = "round";
  const roadP = new Path2D();
  for (const R2 of plan.roads) {
    roadP.moveTo(R2[0][0], R2[0][1]);
    for (let k = 1; k < R2.length; k++) {
      roadP.lineTo(R2[k][0], R2[k][1]);
    }
  }
  const bulbP = new Path2D();
  for (const [bx, by, br] of plan.bulbs) {
    bulbP.moveTo(bx + br, by);
    bulbP.arc(bx, by, br, 0, Math.PI * 2);
  }
  const casing = Math.max(0.05, px * 2.4), surface = Math.max(0.034, px * 1.4);
  g.strokeStyle = "rgba(70,66,58,.55)";
  g.lineWidth = casing;
  g.stroke(roadP);
  g.save();
  g.lineWidth = casing - surface;
  g.strokeStyle = "rgba(70,66,58,.55)";
  g.stroke(bulbP);
  g.restore();
  g.strokeStyle = "#b8b4a8";
  g.lineWidth = surface;
  g.stroke(roadP);
  g.fillStyle = "#b8b4a8";
  g.fill(bulbP);
}

function paintSuburbBuild(g, upx, v, kind) {
  const plan = suburbPlan(v, kind === "small");
  const px = 1 / upx;
  if (kind === "small") {
    // the small (hill) version has no ground sprite under it: its own roads, kept to its little
    // patch
    g.save();
    hexPath(g, 0, 0, 1, plan.lim + 0.08);
    g.clip();
    suburbRoads(g, plan, px);
    g.restore();
  }
  const items = [];
  const shadows = new Path2D();
  for (const h of plan.houses) {
    const a = h.ridge === 0 ? h.s : h.s * 0.72, b = h.ridge === 0 ? h.s * 0.72 : h.s;
    const F = foot(h.x, h.y, a, b);
    const hw = Math.max(h.s * 0.55, px * 2), hr = Math.max(h.s * 0.45, px * 1.5);
    poly(shadows, shadowOf(F, hw + hr * 0.6));
    const lineW = upx * h.s > 14 ? px * 0.8 : 0;
    items.push({ y: h.y, draw: () => gable(g, F, hw, hr, h.wall, h.roof, h.ridge, lineW) });
  }
  for (const t of plan.trees) {
    const rad = Math.max(t.h * 0.6, px * 2);
    items.push({ y: t.y, draw: () => treeShape(g, t.x, t.y, rad, t.conifer, true) });
  }
  const am = plan.amenity;
  if (am) {
    const F = foot(am.x, am.y, am.a, am.b);
    const h = am.kind === "mall" ? 0.05 : 0.07;
    poly(shadows, shadowOf(F, h));
    items.push({ y: am.y, draw: () => amenityBuilding(g, am, F, h, px, upx) });
  }
  g.fillStyle = "rgba(22,24,12,.24)";
  g.fill(shadows);
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    it.draw();
  }
}

/** A strip mall or a school: a low box with a storefront / window band on the lit face. */
function amenityBuilding(g, am, F, h, px, upx) {
  const wall = am.kind === "mall" ? [226, 214, 188] : [178, 96, 72];
  const [N, E, S, W] = F;
  const [Nt, Et, St, Wt] = F.map((q) => up(q, h));
  fillPoly(g, [W, S, St, Wt], css(wall));
  fillPoly(g, [S, E, Et, St], css(shade(wall, -0.32)));
  fillPoly(g, [Nt, Et, St, Wt], css(am.kind === "mall" ? [196, 192, 182] : [150, 148, 140]));
  // a storefront / window band on the lit face
  const bz = h * 0.35, bh = h * 0.3;
  const band = am.kind === "mall" ? "rgba(60,80,104,.7)" : "rgba(240,236,224,.6)";
  fillPoly(g, [up(W, bz), up(S, bz), up(S, bz + bh), up(W, bz + bh)], band);
  if (upx > 40) {
    g.beginPath();
    poly(g, [W, Wt, Nt, Et, E, S]);
    g.strokeStyle = "rgba(40,28,18,.35)";
    g.lineWidth = px * 0.8;
    g.stroke();
  }
}

/** Suburban fringe sprites for terrain.js (same shape as its SPRITES entries; boxes in R units). */
export const SUBURB_ART = Object.freeze({
  ground: { box: { x0: -0.92, y0: -1.02, x1: 0.92, y1: 1.02 }, paint: paintSuburbGround },
  build: { box: { x0: -0.92, y0: -1.1, x1: 0.92, y1: 1.0 }, paint: paintSuburbBuild },
});

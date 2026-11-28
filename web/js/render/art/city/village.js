// A village tile: country roads, a few houses, a landmark, garden trees and fields.
import { css, mix, shade } from "../../../color.js";
import { rng } from "../sprites.js";
import { P, fillPoly, foot, hexRho, iso, pick, poly } from "./iso.js";
import { drawChurch, drawWaterTower } from "./landmarks.js";

/**
 * A village: one or two country roads, 6-10 houses along them, a landmark, garden trees and fields
 * around. Returns the standing items [{y, draw()}].
 */
export function paintVillage(p, seed, accent, Rpx) {
  const R = p.R;
  const r = rng(seed * 7919 + 101);
  const roadW = Math.max(R * 0.05, p.px(2.6)), roadIn = Math.max(R * 0.03, p.px(1.4));
  const hs = Math.max(R * 0.048, p.px(2.6)); // house half size
  const S = hs * 2.35; // spacing along a road
  const side = roadW / 2 + hs * 0.9 + Math.max(R * 0.012, p.px(0.8));
  const v0 = (r() - 0.5) * 0.08 * R; // main road along A at v = v0
  // road along B at u
  const cross = r() < 0.7 ? { u: (r() - 0.5) * 0.2 * R, v1: (0.26 + r() * 0.12) * R } : null;
  const cu = cross ? cross.u : 0;
  const V = { p, g: p.g, R, r, roadW, roadIn, hs, S, side, v0, cross, cu };
  const spots = houseSpots(V);
  // The landmark sits behind the main road near the crossroads; spots too close to it are dropped.
  const church = r() < 0.62;
  const lm = { u: cu + S * 1.1, v: v0 - side - hs * (church ? 0.5 : 0.2) };
  const free = spots.filter((sp) => Math.hypot(sp.u - lm.u, sp.v - lm.v) > hs * 3.2);
  const houses = free.slice(0, houseCap(Rpx));
  const items = [];
  for (const sp of houses) {
    const [x, y] = iso(sp.u, sp.v);
    const wall = pick(P.walls, r());
    const roof = r() < 0.2 ? mix(P.roofs[0], accent, 0.55) : pick(P.roofs, r());
    const a = hs * (sp.along === 0 ? 1.05 : 0.75) * (0.9 + r() * 0.2);
    const b = hs * (sp.along === 0 ? 0.75 : 1.05) * (0.9 + r() * 0.2);
    items.push({ y, draw: () => p.house(x, y, a, b, wall, roof, sp.along) });
  }
  const [lx, ly] = iso(lm.u, lm.v);
  items.push({
    y: ly,
    draw: () => (church ? drawChurch(p, lx, ly, hs * 1.35, accent)
      : drawWaterTower(p, lx, ly, hs * 1.1, accent)),
  });
  const placed = houses.map((sp) => [sp.u, sp.v]).concat([[lm.u, lm.v]]);
  gardenTrees(V, items, placed);
  if (p.detail >= 1) {
    villageFields(V, placed);
  }
  villageRoads(V);
  return items;
}

function houseCap(Rpx) {
  if (Rpx < 34) {
    return 6;
  }
  return Rpx < 56 ? 8 : 10;
}

/** House spots along the roads, nearest the crossroads first (a compact cluster). */
function houseSpots({ R, r, S, side, v0, cross, cu }) {
  const spots = [];
  for (let u = -0.44 * R; u <= 0.44 * R; u += S) {
    if (cross && Math.abs(u - cross.u) < S * 0.8) {
      continue;
    }
    for (const sg of [-1, 1]) {
      spots.push({ u, v: v0 + sg * side, along: 0 });
    }
  }
  if (cross) {
    for (let v = -cross.v1; v <= cross.v1; v += S) {
      if (Math.abs(v - v0) < S * 0.8) {
        continue;
      }
      for (const sg of [-1, 1]) {
        spots.push({ u: cross.u + sg * side, v, along: 1 });
      }
    }
  }
  for (const sp of spots) {
    sp.d = Math.hypot(sp.u - cu, sp.v - v0) * (0.8 + r() * 0.4);
  }
  spots.sort((a, b) => a.d - b.d);
  return spots;
}

/** Garden trees between and behind the houses, away from the roads and the buildings. */
function gardenTrees({ p, R, r, roadW, hs, S, v0, cross, cu }, items, placed) {
  const roadDist = (u, v) => Math.min(
      Math.abs(v - v0), cross && Math.abs(v) <= cross.v1 + S ? Math.abs(u - cross.u) : Infinity);
  const nTrees = 7 + Math.floor(r() * 4);
  const treeR = Math.max(R * 0.042, p.px(2.2));
  for (let k = 0, tries = 0; k < nTrees && tries < 140; tries++) {
    const ang = r() * Math.PI * 2, rad = (0.12 + r() * 0.46) * R;
    const u = cu + Math.cos(ang) * rad, v = v0 + Math.sin(ang) * rad * 0.8;
    const [x, y] = iso(u, v);
    if (hexRho(x, y, R) > 0.7) {
      continue;
    }
    if (roadDist(u, v) < roadW + treeR) {
      continue;
    }
    if (placed.some(([pu, pv]) => Math.hypot(pu - u, pv - v) < hs * 1.7)) {
      continue;
    }
    placed.push([u, v]);
    const conifer = r() < 0.25, tr = treeR * (0.85 + r() * 0.3);
    items.push({ y, draw: () => p.tree(x, y, tr, conifer) });
    k++;
  }
}

/** Fields (near+): a few striped patches in the outer ring, away from the main road. */
function villageFields({ p, g, R, r, roadW, hs, v0, cross }, placed) {
  const nF = 3 + Math.floor(r() * 2);
  for (let k = 0, tries = 0; k < nF && tries < 30; tries++) {
    const ang = r() * Math.PI * 2, rad = (0.52 + r() * 0.16) * R;
    const u = Math.cos(ang) * rad, v = Math.sin(ang) * rad;
    const fa = (0.1 + r() * 0.07) * R, fb = (0.07 + r() * 0.05) * R;
    const F = foot(...iso(u, v), fa, fb);
    if (F.some(([fx, fy]) => hexRho(fx, fy, R) > 0.84)) {
      continue;
    }
    if (Math.abs(v - v0) < fb + roadW * 2) {
      continue;
    }
    if (cross && Math.abs(u - cross.u) < fa + roadW * 2 && Math.abs(v) < cross.v1) {
      continue;
    }
    const near = ([pu, pv]) => Math.abs(pu - u) < fa + hs * 1.5 && Math.abs(pv - v) < fb + hs * 1.5;
    if (placed.some(near)) {
      continue;
    }
    placed.push([u, v]);
    const col = pick(P.field, r());
    fillPoly(g, F, css(col, 0.9));
    // furrows along the long side
    g.beginPath();
    const [N, E, S2, W] = F;
    const nS = Math.max(3, Math.round((fb * 2 * p.s) / 2.4));
    for (let q = 1; q < nS; q++) {
      const t = q / nS;
      g.moveTo(N[0] + (W[0] - N[0]) * t, N[1] + (W[1] - N[1]) * t);
      g.lineTo(E[0] + (S2[0] - E[0]) * t, E[1] + (S2[1] - E[1]) * t);
    }
    g.strokeStyle = css(shade(col, -0.25), 0.5);
    g.lineWidth = p.px(0.6);
    g.stroke();
    g.beginPath();
    poly(g, F);
    g.strokeStyle = "rgba(70,60,30,.35)";
    g.lineWidth = p.px(0.6);
    g.stroke();
  }
}

/** Trodden ground under the houses, then the roads (the main one fades out to the hex edge). */
function villageRoads({ g, R, roadW, roadIn, v0, cross, cu }) {
  // A warm, light patch of trodden ground under the houses (lighter, not a dark vignette).
  const [gx, gy] = iso(cu, v0);
  const gr = g.createRadialGradient(gx, gy, 0, gx, gy, R * 0.5);
  gr.addColorStop(0, "rgba(236,226,186,.2)");
  gr.addColorStop(1, "rgba(236,226,186,0)");
  g.fillStyle = gr;
  g.fillRect(gx - R * 0.5, gy - R * 0.5, R, R);
  // Roads: the main road runs on to the hex edge (fading), the cross road stops in the village.
  const road = new Path2D();
  const [m0x, m0y] = iso(-0.6 * R, v0), [m1x, m1y] = iso(0.6 * R, v0);
  road.moveTo(m0x, m0y);
  road.lineTo(m1x, m1y);
  if (cross) {
    const [c0x, c0y] = iso(cross.u, -cross.v1), [c1x, c1y] = iso(cross.u, cross.v1);
    road.moveTo(c0x, c0y);
    road.lineTo(c1x, c1y);
  }
  const tail = new Path2D();
  for (const sg of [-1, 1]) {
    const [ax, ay] = iso(sg * 0.6 * R, v0), [bx, by] = iso(sg * 0.8 * R, v0);
    tail.moveTo(ax, ay);
    tail.lineTo(bx, by);
  }
  g.lineCap = "round";
  for (const [P2, a] of [[road, 1], [tail, 0.5]]) {
    g.strokeStyle = css(P.roadEdge, 0.5 * a);
    g.lineWidth = roadW;
    g.stroke(P2);
    g.strokeStyle = css(P.road, 0.95 * a);
    g.lineWidth = roadIn;
    g.stroke(P2);
  }
}

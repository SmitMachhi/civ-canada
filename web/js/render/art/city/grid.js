// A town-or-bigger tile: lawn base, paved street grid and block surfaces, then the standing items.
import { hash01 } from "../../../hex.js";
import { css, mix, shade } from "../../../color.js";
import { paintHillGround } from "./hillGrounds.js";
import { hillExtent, hillItems } from "./parliamentHill.js";
import { fringeItems, lotItems } from "./gridItems.js";
import { P, foot, hexPath, iso, poly } from "./iso.js";
import { gridLayout } from "./layout.js";
import { CITY_CLASSES } from "./size.js";

/** Town and bigger: lawn base, paved street grid, block fills; returns the standing items. */
export function paintGrid(p, cls, seed, Rpx, capital) {
  const R = p.R;
  const lay = gridLayout(cls, seed, R, Rpx, capital);
  const ci = CITY_CLASSES.indexOf(cls);
  gridLawn(p, cls, seed);
  const pad = gridPad(p, lay, ci);
  gridBlocks(p, lay);
  // 4. Lane markings on the two main avenues (close).
  if (p.detail >= 2 && ci >= 2) {
    gridAvenues(p, lay.L, pad);
  }
  const C = capital ? hillExtent(R, Rpx) : null;
  if (C) {
    paintHillGround(p, C);
  }
  // 5. Everything that stands up.
  const r0 = (id, salt) => hash01(seed * 7919 + id, salt);
  const hMax = R * (capital ? Math.min(cls.height, 0.24) : cls.height);
  const items = lotItems(p, lay, ci, hMax, r0);
  // Fringe: houses and trees on the lawn outside the pad.
  items.push(...fringeItems(p, lay, r0));
  if (C) {
    items.push(...hillItems(p, C));
  }
  return items;
}

/**
 * 1. A suburban lawn base, opaque in the middle and feathered out to nothing near the hex edge, so
 * the built-up land blends into the forest, fields or suburbs around it (no pad, no rim).
 */
function gridLawn(p, cls, seed) {
  const g = p.g, R = p.R;
  g.save();
  hexPath(g, 0, 0, R, 0.97);
  g.clip();
  const lawn = mix(mix(P.lawn, [96, 128, 66], 0.4), P.concrete, cls.grey * 0.6);
  const lg = g.createRadialGradient(-R * 0.08, -R * 0.1, 0, 0, 0, R * 0.97);
  lg.addColorStop(0, css(shade(lawn, 0.04)));
  lg.addColorStop(0.5, css(lawn, 0.96));
  lg.addColorStop(0.7, css(shade(lawn, -0.06), 0.5));
  lg.addColorStop(0.88, css(shade(lawn, -0.08), 0));
  g.fillStyle = lg;
  g.fillRect(-R, -R, 2 * R, 2 * R);
  // a little mottling so the base isn't flat (kept inside the opaque middle)
  for (let k = 0; k < 6; k++) {
    const mx = (hash01(seed, 40 + k) - 0.5) * 0.9 * R, my = (hash01(seed, 50 + k) - 0.5) * 0.9 * R;
    const mr = R * (0.16 + hash01(seed, 60 + k) * 0.2);
    const mg = g.createRadialGradient(mx, my, 0, mx, my, mr);
    const c = k % 2 ? "40,60,20" : "230,236,190";
    mg.addColorStop(0, `rgba(${c},.12)`);
    mg.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = mg;
    g.fillRect(mx - mr, my - mr, 2 * mr, 2 * mr);
  }
  g.restore();
}

/** 2. The pad: kerb (with a soft feather) and asphalt, the union of the blocks' street cells. */
function gridPad(p, { L, half, lots }, ci) {
  const g = p.g, R = p.R;
  const kw = Math.max(p.px(0.9), L * 0.05);
  const pad = new Path2D(), kerb = new Path2D();
  for (const l of lots) {
    poly(pad, foot(l.x, l.y, half, half));
    poly(kerb, foot(l.x, l.y, half + kw, half + kw));
  }
  g.save();
  hexPath(g, 0, 0, R, 0.95); // keep the feather off the neighbouring hexes
  g.clip();
  p.feather(kerb, css(P.kerb), R * 0.05, "rgba(40,36,28,.55)");
  g.fillStyle = css(shade(P.asphalt, ci * 0.03));
  g.fill(pad);
  g.restore();
  return pad;
}

function lotKind(type) {
  if (type === "res") {
    return "lawn";
  }
  if (type === "park") {
    return "park";
  }
  if (type === "plaza") {
    return "plaza";
  }
  return "paved";
}

/** 3. Blocks: a sidewalk, then the block's own surface. */
function gridBlocks(p, { L, bh, lots }) {
  const g = p.g;
  const swk = Math.max(p.px(0.55), L * 0.035);
  const paths = {
    walk: new Path2D(), paved: new Path2D(), lawn: new Path2D(), park: new Path2D(),
    plaza: new Path2D(),
  };
  const parkWalks = new Path2D();
  for (const l of lots) {
    if (l.type === "reserved") {
      continue;
    }
    poly(paths.walk, foot(l.x, l.y, bh, bh));
    const kind = lotKind(l.type);
    const F = foot(l.x, l.y, bh - swk, bh - swk);
    poly(paths[kind], F);
    if (l.type === "park" && p.detail >= 1) {
      const [N, E, S, W] = F;
      parkWalks.moveTo(N[0], N[1]);
      parkWalks.lineTo(S[0], S[1]);
      parkWalks.moveTo(W[0], W[1]);
      parkWalks.lineTo(E[0], E[1]);
    }
  }
  g.fillStyle = css(P.walk);
  g.fill(paths.walk);
  g.fillStyle = css(P.concrete);
  g.fill(paths.paved);
  g.fillStyle = css(P.lawnBlock);
  g.fill(paths.lawn);
  g.fillStyle = css(P.park);
  g.fill(paths.park);
  g.fillStyle = css(P.plazaInner);
  g.fill(paths.plaza);
  if (p.detail >= 1) {
    g.strokeStyle = css(P.path, 0.9);
    g.lineWidth = Math.max(p.px(0.8), L * 0.04);
    g.stroke(parkWalks);
  }
}

function gridAvenues(p, L, pad) {
  const g = p.g;
  const avenue = new Path2D();
  const reach = p.R * 1.2;
  for (const off of [0.5, -0.5]) {
    const [ax, ay] = iso(-reach, off * L), [bx, by] = iso(reach, off * L);
    avenue.moveTo(ax, ay);
    avenue.lineTo(bx, by);
    const [cx, cy] = iso(off * L, -reach), [dx, dy] = iso(off * L, reach);
    avenue.moveTo(cx, cy);
    avenue.lineTo(dx, dy);
  }
  g.save();
  g.clip(pad);
  g.setLineDash([p.px(2.2), p.px(2.2)]);
  g.strokeStyle = "rgba(240,214,130,.6)";
  g.lineWidth = p.px(0.7);
  g.stroke(avenue);
  g.setLineDash([]);
  g.restore();
}

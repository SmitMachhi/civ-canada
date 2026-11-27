// The capitol complex: a stone plaza, a tree-lined mall with an obelisk, and the domed capitol.
import { css, shade } from "../../../color.js";
import { drawCapitol } from "./capitolBuilding.js";
import { P, fillPoly, foot, iso } from "./iso.js";

export function capitolExtent(R, Rpx) {
  // grows a bit when zoomed out, to stay legible
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return {
    q, half: q * 2.9, mallFrom: q * 2.9, mallTo: Math.min(R * 0.78, q * 8.5), mallHalf: q * 1.05,
  };
}

export function reservedByCapitol(u, v, L, C) {
  const h = L * 0.5;
  const inSq = Math.abs(u) - h < C.half && Math.abs(v) - h < C.half;
  const inMall = u + h > C.mallFrom && u - h < C.mallTo && Math.abs(v) - h < C.mallHalf;
  return inSq || inMall;
}

export function paintCapitolGround(p, C) {
  const g = p.g;
  // stone plaza
  fillPoly(g, foot(0, 0, C.half, C.half), css(P.plaza));
  fillPoly(g, foot(0, 0, C.half * 0.82, C.half * 0.82), css(P.plazaInner));
  // the mall: lawn with two gravel walks and rows of trees
  const mu = (C.mallFrom + C.mallTo) / 2, mh = (C.mallTo - C.mallFrom) / 2;
  const [mx, my] = iso(mu, 0);
  fillPoly(g, foot(mx, my, mh, C.mallHalf), css(P.lawn));
  if (p.detail >= 1) {
    for (const sv of [-0.55, 0.55]) {
      const [ax, ay] = iso(C.mallFrom, sv * C.mallHalf);
      const [bx, by] = iso(C.mallTo, sv * C.mallHalf);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.strokeStyle = css(P.path, 0.85);
      g.lineWidth = Math.max(p.px(1), C.q * 0.12);
      g.stroke();
    }
    // reflecting pool near the far end
    const [rx, ry] = iso(C.mallTo - C.q * 1.6, 0);
    fillPoly(g, foot(rx, ry, C.q * 0.9, C.q * 0.22), "rgba(110,170,210,.95)");
  }
}

/** Items to draw in depth order for the capitol complex: [{y, draw()}]. */
export function capitolItems(p, C) {
  const items = [];
  const q = C.q;
  // tree rows along the mall
  if (p.detail >= 1) {
    const nT = Math.max(2, Math.floor((C.mallTo - C.mallFrom - q) / Math.max(q * 0.9, p.px(5))));
    for (let k = 0; k <= nT; k++) {
      const u = C.mallFrom + q * 0.5 + ((C.mallTo - C.mallFrom - q * 1.6) * k) / nT;
      for (const sv of [-0.95, 0.95]) {
        const [tx, ty] = iso(u, sv * C.mallHalf);
        items.push({ y: ty, draw: () => p.tree(tx, ty, Math.max(q * 0.22, p.px(1.6))) });
      }
    }
  }
  // the obelisk at the far end of the mall
  const [ox, oy] = iso(C.mallTo - q * 0.4, 0);
  items.push({ y: oy, draw: () => drawObelisk(p, ox, oy, q) });
  // the capitol: a long marble block (long axis along B), a portico toward the mall, a drum and a
  // dome
  items.push({ y: 0, draw: () => drawCapitol(p, q) });
  return items;
}

function drawObelisk(p, ox, oy, q) {
  const a = Math.max(q * 0.13, p.px(1.2)), h = q * 2.1;
  const F = foot(ox, oy, a, a);
  p.shadow(F, h);
  const t = p.box(F, 0, h, P.marble, { outline: false });
  const tip = [ox, oy - h - a * 2.4];
  fillPoly(p.g, [t.W, t.S, tip], css(shade(P.marble, 0.05)));
  fillPoly(p.g, [t.S, t.E, tip], css(shade(P.marble, -0.3)));
}

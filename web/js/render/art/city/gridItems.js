// The standing items of a town-or-bigger tile, per block type and on the fringe: [{y, draw()}].
import { css, mix } from "../../../color.js";
import { drawBlock, drawCore } from "./buildings.js";
import { P, iso, pick } from "./iso.js";
import { drawChurch, drawPlaza } from "./landmarks.js";
import { parcels } from "./layout.js";

/** Items of every block of the layout; r0(id, salt) is the tile's hash. */
export function lotItems(p, lay, ci, hMax, r0) {
  const { bh, lots } = lay;
  const items = [];
  const big = bh * p.s >= 6; // blocks big enough to subdivide (css px)
  const top = { tallest: null };
  for (const l of lots) {
    const r = (salt) => r0(l.id, salt);
    const { x, y } = l;
    if (l.type === "core") {
      coreItem(p, l, bh, hMax, r, top, items);
    } else if (l.type === "mid") {
      midItems(p, l, lay, ci, big, r, items);
    } else if (l.type === "res") {
      resItems(p, l, bh, big, r, items);
    } else if (l.type === "park") {
      parkItems(p, l, bh, big, r, items);
    } else if (l.type === "plaza") {
      items.push({ y, draw: () => drawPlaza(p, x, y, bh, p.accent) });
    } else if (l.type === "civic") {
      items.push({ y, draw: () => drawChurch(p, x, y, bh * 0.5, p.accent) });
    }
  }
  return items;
}

function coreItem(p, { x, y, c }, bh, hMax, r, top, items) {
  const h = Math.max(p.px(7), hMax * (0.3 + 0.7 * c ** 1.4 * (0.55 + 0.45 * r(21))));
  const it = { y, h, draw: () => drawCore(p, x, y, bh, h, r, it === top.tallest) };
  if (!top.tallest || h > top.tallest.h) {
    top.tallest = it;
  }
  items.push(it);
}

/** How many parcels a mid-rise lot splits into: one unless big, then a roll on r(25). */
function splitCount(big, r) {
  if (!big || r(25) < 0.3) {
    return 1;
  }
  if (r(25) < 0.55) {
    return 2;
  }
  if (r(25) < 0.8) {
    return 3;
  }
  return 4;
}

function midItems(p, { x, y, c }, { L, bh }, ci, big, r, items) {
  const h = Math.max(p.px(3.5), p.R * (0.045 + 0.06 * r(24)) * (0.8 + ci * 0.12) * (0.6 + 0.6 * c));
  const split = splitCount(big, r);
  for (const pc of parcels(split, bh)) {
    const [ox, oy] = iso(pc.u, pc.v);
    const gap = Math.max(p.px(0.45), L * 0.018);
    const k = pc.k;
    items.push({
      y: y + oy,
      draw: () => {
        drawBlock(p, x + ox, y + oy, pc.a - gap, pc.b - gap, h * (0.7 + 0.55 * r(26 + k)), r, k);
      },
    });
  }
}

function resItems(p, { x, y }, bh, big, r, items) {
  const spots = big ? [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] : [[0, 0]];
  spots.forEach(([su, sv], k) => {
    const [hx, hy] = iso(su * bh, sv * bh);
    const sz = big ? 0.34 : 0.55;
    const along = r(100 + k) < 0.5 ? 0 : 1;
    const a = bh * sz * (along === 0 ? 1 : 0.75) * (0.9 + r(50 + k) * 0.2);
    const b = bh * sz * (along === 0 ? 0.75 : 1) * (0.9 + r(60 + k) * 0.2);
    const wall = pick(P.walls, r(70 + k));
    const roof = r(80 + k) < 0.2 ? mix(P.roofs[0], p.accent, 0.6) : pick(P.roofs, r(90 + k));
    items.push({ y: y + hy, draw: () => p.house(x + hx, y + hy, a, b, wall, roof, along) });
  });
  if (big && p.detail >= 1 && r(105) < 0.7) {
    const tr = Math.max(bh * 0.2, p.px(1.6));
    items.push({ y: y + 0.001, draw: () => p.tree(x, y, tr, r(106) < 0.2) });
  }
}

function parkTreeCount(detail, big) {
  if (detail === 0) {
    return 2;
  }
  return big ? 6 : 3;
}

/** A park: a pond (painted at once, close and big) and its trees. */
function parkItems(p, { x, y }, bh, big, r, items) {
  const g = p.g;
  const nT = parkTreeCount(p.detail, big);
  if (p.detail >= 2 && big) {
    const [px2, py2] = iso(bh * 0.3, -bh * 0.25);
    g.beginPath();
    g.ellipse(x + px2, y + py2, bh * 0.32, bh * 0.17, 0, 0, Math.PI * 2);
    g.fillStyle = css(P.pond);
    g.fill();
    g.strokeStyle = "rgba(240,250,255,.6)";
    g.lineWidth = p.px(0.6);
    g.stroke();
  }
  for (let k = 0; k < nT; k++) {
    const [tx, ty] = iso((r(110 + k) - 0.5) * bh * 1.5, (r(120 + k) - 0.5) * bh * 1.5);
    const tr = Math.max(bh * 0.2, p.px(1.6));
    items.push({ y: y + ty, draw: () => p.tree(x + tx, y + ty, tr, r(130 + k) < 0.3) });
  }
}

/** Houses and trees on the lawn outside the pad. */
export function fringeItems(p, { L, fringe }, r0) {
  const items = [];
  for (const f of fringe) {
    const r = (salt) => r0(f.id, salt);
    const n = 1 + (r(200) < 0.6 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const [ox, oy] = iso((r(201 + k) - 0.5) * L * 0.6, (r(211 + k) - 0.5) * L * 0.6);
      const hx = f.x + ox, hy = f.y + oy;
      if (r(221 + k) < 0.45) {
        const tr = Math.max(L * 0.1, p.px(1.6));
        items.push({ y: hy, draw: () => p.tree(hx, hy, tr, r(231 + k) < 0.3) });
      } else {
        const a = Math.max(L * 0.14, p.px(2)), b = a * 0.75;
        const wall = pick(P.walls, r(241 + k)), roof = pick(P.roofs, r(251 + k));
        const along = r(261 + k) < 0.5 ? 0 : 1;
        items.push({ y: hy, draw: () => p.house(hx, hy, a, b, wall, roof, along) });
      }
    }
  }
  return items;
}

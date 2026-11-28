// The Château Frontenac on Québec's tile: brick wings under steep copper roofs round the tall
// central tower, round turrets at the corners, on top of Cap Diamant with the Dufferin Terrace
// boardwalk along the cliff edge toward the river (lower right).
import { css, shade } from "../../../color.js";
import { hipRoof } from "./gothic.js";
import { P, fillPoly, foot, iso } from "./iso.js";
import { turret } from "./turret.js";

const BRICK = [176, 100, 72], TRIM = [222, 206, 176], ROCK = [128, 116, 100];

function extent(R, Rpx) {
  const q = R * 0.1 * Math.max(1, Math.min(1.5, 26 / Rpx));
  return { q, half: q * 2.5, front: q * 2.5 + q * 1.5 };
}

/** The château's square and, in front of it, the terrace and the cliff (no street blocks). */
const reserved = (u, v, L, C) => {
  const h = L / 2;
  return Math.abs(v) - h < C.half && u - h < C.front && u + h > -C.half;
};

/** Lawn on the cape, the boardwalk along its edge and the rock face dropping below. */
function ground(p, C) {
  const g = p.g, q = C.q;
  fillPoly(g, foot(0, 0, C.half, C.half), css(P.lawn));
  const [cx, cy] = iso(0.5 * q, 0);
  fillPoly(g, foot(cx, cy, q * 1.4, q * 1.1), css(P.plazaInner));
  // the terrace: a strip of planks along the cliff edge
  const u0 = C.half, u1 = C.half + q * 0.55;
  const [tx, ty] = iso((u0 + u1) / 2, 0);
  fillPoly(g, foot(tx, ty, (u1 - u0) / 2, C.half), "#c8a678");
  // the cliff face below the terrace's front edge
  const a = iso(u1, -C.half), b = iso(u1, C.half), drop = q * 1.1;
  const rg = g.createLinearGradient(0, a[1], 0, a[1] + drop * 2);
  rg.addColorStop(0, css(shade(ROCK, 0.1)));
  rg.addColorStop(1, css(shade(ROCK, -0.35)));
  fillPoly(g, [a, b, [b[0], b[1] + drop], [a[0], a[1] + drop]], rg);
  if (p.detail >= 1) {
    g.beginPath();
    for (let k = 1; k < 7; k++) {
      const t = k / 7, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      g.moveTo(x, y + drop * 0.15);
      g.lineTo(x + q * 0.08, y + drop * 0.85);
    }
    g.strokeStyle = "rgba(60,50,40,.35)";
    g.lineWidth = p.px(0.6);
    g.stroke();
  }
}

/** The château (one item, drawn back to front inside) and the terrace kiosks. */
function items(p, C) {
  const q = C.q, out = [{ y: 0, draw: () => drawChateau(p, q) }];
  for (const v of [-1.6, -0.5, 0.6, 1.7]) {
    const [x, y] = iso(C.half + q * 0.28, v * q);
    out.push({ y, draw: () => kiosk(p, x, y, q) });
  }
  return out;
}

export const chateauFrontenac = { extent, reserved, ground, items, skyline: 0.26 };

// Wings in q units: centre (u, v), half sizes (a, b), wall height h, roof rise r.
const WINGS = [
  { u: -1.0, v: 0, a: 0.5, b: 1.9, h: 1.25, r: 0.7 },
  { u: 0.15, v: -1.45, a: 1.05, b: 0.45, h: 1.15, r: 0.62 },
  { u: 0.15, v: 1.45, a: 1.05, b: 0.45, h: 1.15, r: 0.62 },
  { u: 0.95, v: 0.55, a: 0.35, b: 0.55, h: 1.0, r: 0.55 },
];
const TOWER = { u: -0.75, v: 0, a: 0.52, b: 0.52, h: 3.3, r: 1.7 };
const TURRETS = [[1.25, -1.5, 0.3], [1.25, 1.5, 0.3], [-1.45, -1.85, 0.26], [0.95, 0, 0.24]];

function drawChateau(p, q) {
  const parts = [...WINGS.map((w) => ({ ...w, kind: "wing" })), { ...TOWER, kind: "tower" },
    ...TURRETS.map(([u, v, r]) => ({ u, v, r, kind: "turret" }))];
  parts.sort((m, n) => m.u + m.v - (n.u + n.v) || (m.kind === "tower") - (n.kind === "tower"));
  for (const t of parts) {
    const [x, y] = iso(t.u * q, t.v * q);
    if (t.kind === "turret") {
      turret(p, x, y, t.r * q, 1.35 * q, 0.9 * q, BRICK, P.copper);
    } else {
      block(p, x, y, t, q);
    }
  }
}

/** A brick block with a cream trim band under a steep copper hipped roof. */
function block(p, x, y, t, q) {
  const F = foot(x, y, t.a * q, t.b * q), h = t.h * q;
  p.shadow(F, h + t.r * q * 0.5);
  p.box(F, 0, h, BRICK);
  if (p.detail >= 1) {
    windows(p, F, h, q, t.kind === "tower");
  }
  const k = hipRoof(p, x, y, t.a * q, t.b * q, h, t.r * q, P.copper);
  if (t.kind === "tower") {
    finial(p, k, q);
  }
}

/** Rows of small windows and a trim band on both visible faces. */
function windows(p, F, h, q, tall) {
  const g = p.g, [, E, S, W] = F;
  const rows = tall ? [0.2, 0.38, 0.56, 0.74] : [0.25, 0.55];
  for (const [A, B, col] of [[W, S, "rgba(60,40,30,.55)"], [S, E, "rgba(30,20,16,.55)"]]) {
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const n = Math.max(1, Math.round(len / Math.max(q * 0.32, p.px(2.4))));
    g.fillStyle = col;
    for (const z of rows) {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t;
        g.fillRect(x - q * 0.05, y - h * z - q * 0.16, q * 0.1, q * 0.16);
      }
    }
    fillPoly(g, [[A[0], A[1] - h * 0.9], [B[0], B[1] - h * 0.9], [B[0], B[1] - h * 0.95],
      [A[0], A[1] - h * 0.95]], css(TRIM, 0.85));
  }
}

/** The tower roof's ridge finial. */
function finial(p, k, q) {
  const g = p.g, [x, y] = k.A;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - q * 0.35);
  g.strokeStyle = "rgba(50,40,30,.9)";
  g.lineWidth = Math.max(p.px(0.6), q * 0.05);
  g.stroke();
}

/** A small green-roofed kiosk on the terrace. */
function kiosk(p, x, y, q) {
  const g = p.g, r = Math.max(q * 0.14, p.px(1)), h = q * 0.32;
  g.fillStyle = "#efe8da";
  g.fillRect(x - r * 0.8, y - h, r * 1.6, h);
  g.beginPath();
  g.moveTo(x - r * 1.3, y - h);
  g.lineTo(x + r * 1.3, y - h);
  g.lineTo(x, y - h - r * 1.4);
  g.closePath();
  g.fillStyle = css(shade(P.copper, -0.05));
  g.fill();
}

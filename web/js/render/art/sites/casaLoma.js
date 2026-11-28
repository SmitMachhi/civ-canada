// Casa Loma: the castle on its hill. A walled green terrace, a long stone range under a red tile
// roof with a gabled bay, a tall round tower with a conical cap at one end and a square
// battlemented tower at the other.
import { plinthIso } from "./landmarkParts.js";
import { fillInk, ink, poly, roundTree } from "./paint.js";

const STONE = "#cdc7ba", STONE_DARK = "#99938a", TILE = "#9e4631", TILE_DARK = "#743022";
const WALLS = [STONE, STONE_DARK, "#bcb6a8"];
const GLASS = "rgba(52,40,30,.82)";
const T = 0.13; // the terrace's height
// ink for the smallest parts (merlons, chimneys): none at map size, where it would fill them
const fine = (upx) => (upx >= 60 ? 0.7 : 0);

const at = (u, v, z = 0) => {
  const [x, y] = plinthIso(u, v);
  return [x, y - z];
};

/** A filled face, inked w px wide (not at all when w is 0). */
function face(g, upx, pts, fill, w = 0.9) {
  poly(g, pts.flat());
  g.fillStyle = fill;
  g.fill();
  if (w > 0) {
    ink(g, upx, w);
  }
}

/** A box on the ground rectangle centred (u, v), half sizes a, b, from z0 up h. */
function box(g, upx, u, v, a, b, z0, h, cols = WALLS, w = 0.9) {
  const c = (du, dv, z) => at(u + du * a, v + dv * b, z);
  const z1 = z0 + h;
  face(g, upx, [c(-1, 1, z0), c(1, 1, z0), c(1, 1, z1), c(-1, 1, z1)], cols[0], w);
  face(g, upx, [c(1, 1, z0), c(1, -1, z0), c(1, -1, z1), c(1, 1, z1)], cols[1], w);
  face(g, upx, [c(-1, -1, z1), c(1, -1, z1), c(1, 1, z1), c(-1, 1, z1)], cols[2], w);
}

/** A hipped roof, ridge along u (a pyramid when a = b), eaves at z, rising hr. */
function hip(g, upx, u, v, a, b, z, hr) {
  const c = (du, dv) => at(u + du * a, v + dv * b, z);
  const d = Math.max(0, a - b), A = at(u - d, v, z + hr), Bq = at(u + d, v, z + hr);
  face(g, upx, [c(-1, -1), c(1, -1), Bq, A], TILE_DARK);
  face(g, upx, [c(-1, 1), c(-1, -1), A], TILE);
  face(g, upx, [c(-1, 1), c(1, 1), Bq, A], TILE);
  face(g, upx, [c(1, 1), c(1, -1), Bq], TILE_DARK);
}

/** A round tower at (u, v): radius r, from z0 up h, shaded down its right side. */
function drum(g, upx, u, v, r, z0, h) {
  const [x, y] = at(u, v, z0), rx = r * 0.976, ry = r * 0.34;
  const body = () => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI);
    g.lineTo(x - rx, y - h);
    g.ellipse(x, y - h, rx, ry, 0, Math.PI, 0, true);
    g.closePath();
  };
  body();
  g.fillStyle = STONE;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = STONE_DARK;
  g.fillRect(x + rx * 0.3, y - h - ry, rx, h + ry * 2);
  g.restore();
  body();
  ink(g, upx, 0.9);
  return [x, y - h, rx, ry];
}

/** The conical cap on a drum's top ellipse, its eaves a little wider than the wall. */
function cone(g, upx, [x, y, rx, ry], hr) {
  const ex = rx * 1.12, ey = ry * 1.12;
  const shape = (a0) => {
    g.beginPath();
    g.ellipse(x, y, ex, ey, 0, a0, Math.PI);
    g.lineTo(x, y - hr);
    g.closePath();
  };
  shape(0);
  g.fillStyle = TILE_DARK;
  g.fill();
  shape(Math.PI * 0.38);
  g.fillStyle = TILE;
  g.fill();
  shape(0);
  ink(g, upx, 0.9);
}

/** n dark window slits, w wide and hw high, along the lit (v-facing) wall of a box. */
function windows(g, u, v, a, b, z0, n, hw, w = 0.05) {
  const k = (w / 2) * (0.24 / 0.69); // the wall's slope on screen
  g.fillStyle = GLASS;
  for (let i = 0; i < n; i++) {
    const [x, y] = at(u - a + ((i + 0.5) * 2 * a) / n, v + b, z0);
    poly(g, [x - w / 2, y - k, x + w / 2, y + k, x + w / 2, y + k - hw, x - w / 2, y - k - hw]);
    g.fill();
  }
}

export function paintCasaLoma(g, upx) {
  terrace(g, upx);
  const [tx, ty] = at(-0.42, 0.4, T);
  roundTree(g, upx, tx, ty, 0.19, "#4f7a3a");
  roundTower(g, upx);
  range(g, upx);
  squareTower(g, upx);
  const [sx, sy] = at(0.36, 0.42, T);
  roundTree(g, upx, sx, sy, 0.16, "#5f8f3e");
}

/** The hill: a lawn held by a stone retaining wall with piers. */
function terrace(g, upx) {
  box(g, upx, 0, 0, 0.7, 0.54, 0, T, ["#b4ad9c", "#847d70", "#6f9a4a"]);
  g.beginPath();
  for (let k = 1; k < 6; k++) {
    const [x, y] = at(-0.7 + k * 0.233, 0.54);
    g.moveTo(x, y);
    g.lineTo(x, y - T);
  }
  for (let k = 1; k < 5; k++) {
    const [x, y] = at(0.7, 0.54 - k * 0.216);
    g.moveTo(x, y);
    g.lineTo(x, y - T);
  }
  ink(g, upx, 0.7, "rgba(40,30,18,.55)");
}

/** The tall round tower at the range's far end: a corbelled top under the red cone. */
function roundTower(g, upx) {
  const u = -0.56, v = -0.14, r = 0.18, h = 0.6;
  const [x, y] = drum(g, upx, u, v, r, T, h);
  g.fillStyle = GLASS;
  g.fillRect(x - r * 0.5, y + h * 0.22, 0.05, 0.13);
  cone(g, upx, drum(g, upx, u, v, r * 1.14, T + h, 0.1), 0.38);
}

/** The long range with its roof, chimneys and the gabled bay on the garden front. */
function range(g, upx) {
  const u = -0.02, v = -0.14, a = 0.52, b = 0.2, h = 0.36;
  box(g, upx, u, v, a, b, T, h);
  windows(g, u, v, a, b, T + 0.05, 8, 0.1);
  windows(g, u, v, a, b, T + 0.21, 8, 0.09);
  hip(g, upx, u, v, a + 0.02, b + 0.02, T + h, 0.26);
  for (const cu of [-0.22, 0.24]) {
    box(g, upx, cu, v, 0.035, 0.035, T + h + 0.2, 0.17, WALLS, fine(upx));
  }
  box(g, upx, 0.02, 0.1, 0.085, 0.05, T, 0.5);
  windows(g, 0.02, 0.1, 0.04, 0.05, T + 0.1, 1, 0.28, 0.06);
  hip(g, upx, 0.02, 0.1, 0.095, 0.06, T + 0.5, 0.17);
}

/** The square tower at the range's near end, with battlements and the flag. */
function squareTower(g, upx) {
  const u = 0.55, v = -0.14, a = 0.125, h = 0.6, m = 0.034;
  box(g, upx, u, v, a, a, T, h);
  windows(g, u, v, a * 0.5, a, T + 0.36, 1, 0.13);
  windows(g, u, v, a * 0.5, a, T + 0.1, 1, 0.12);
  // a corbelled parapet, then merlons at its corners and mid-sides, back to front
  const pa = a * 1.16, top = T + h + 0.06;
  box(g, upx, u, v, pa, pa, T + h, 0.06);
  const spots = [[-1, -1], [0, -1], [-1, 0], [1, -1], [-1, 1], [1, 0], [0, 1], [1, 1]];
  for (const [du, dv] of spots) {
    box(g, upx, u + du * (pa - m), v + dv * (pa - m), m, m, top, 0.055, WALLS, fine(upx));
  }
  const [fx, fy] = at(u, v, top);
  g.beginPath();
  g.moveTo(fx, fy);
  g.lineTo(fx, fy - 0.34);
  ink(g, upx, 0.9);
  g.beginPath();
  g.rect(fx, fy - 0.34, 0.2, 0.1);
  fillInk(g, upx, "#d52b1e", 0.7);
  g.fillStyle = "#ffffff";
  g.fillRect(fx + 0.05, fy - 0.335, 0.1, 0.09);
  g.fillStyle = "#d52b1e";
  g.beginPath();
  g.arc(fx + 0.1, fy - 0.29, 0.026, 0, Math.PI * 2);
  g.fill();
}

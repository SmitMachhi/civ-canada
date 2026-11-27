// The City View's marks (screen space): tile-yield pills, district plaques and site labels, laid
// out together so they keep clear of each other and of the open city's banner. Live, they draw in
// two passes around the banners (render/banners.js runs between overlay z < 100 and z >= 100):
// whatever overlaps the open city's banner goes under it (z 8), everything else over the faded
// neighbour banners (z 120), so no other city's plate can bury the metro. Share images keep a
// single pass under all banners (they only take overlays below z 100).
//
//   drawMarks(ctx, cam, pass, s) s = {app, model, focusCell, banner, colors}; pass = "under" |
//   "over" | "all"
import { drawIcon, hasIcon } from "../../icons.js";
import { compact } from "./fmt.js";
import { resourceValue } from "./model.js";
import { SANS, clip, hexScreen, overlaps, roundRect, tentMark } from "./mapShapes.js";
import { pill, pillWidth, siteLabel, siteLabelWidth } from "./mapLabels.js";

const plaqueText = (d) => `${clip(d.short || "", 18)}${d.lq != null ? ` ×${d.lq.toFixed(1)}` : ""}`;
const plaqueFont = (r) => `600 ${Math.round(Math.min(11, Math.max(9, r * 0.32)))}px ${SANS}`;

// Districts (real, from districts.json; schematic positions): hex plaques with the industry icon
// and, nearer, its name and LQ, as [d, sx, sy, r, label].
function collectPlaques(m, g, cam, Rpx, onScreen) {
  const plaques = [];
  if (Rpx < 9) return plaques;
  const r = Math.max(9, Math.min(30, Rpx * 0.42));
  const label = Rpx >= 36;
  const lift = Rpx >= 18 ? Rpx * 0.12 : 0; // room for the tile-yield pill below
  for (const d of m.placed) {
    const [sx, sy] = cam.toScreen(g.cx(d.cell), g.cy(d.cell));
    if (onScreen(sx, sy, r * 3)) plaques.push([d, sx, sy - lift, r, label]);
  }
  if (m.inCity.length && m.city.cell != null && Rpx >= 22) {
    // Small metros: the remaining districts in a row across the lower part of the city's hex.
    const [cx, cy] = cam.toScreen(g.cx(m.city.cell), g.cy(m.city.cell));
    const n = m.inCity.length;
    const rMax = Math.max(8, Math.min(15, Rpx * 0.17));
    const step = Math.min(rMax * 2.3, (Rpx * 1.6) / Math.max(1, n));
    const rr = Math.max(6, Math.min(rMax, step / 2.15));
    m.inCity.forEach((d, k) => plaques.push([d, cx + (k - (n - 1) / 2) * step, cy + Rpx * 0.62, rr,
      false]));
  }
  return plaques;
}

function plaqueRect(ctx, d, sx, sy, r, label) {
  if (!label) return { x: sx - r, y: sy - r, w: 2 * r, h: 2 * r };
  ctx.font = plaqueFont(r);
  const tw = ctx.measureText(plaqueText(d)).width + 10;
  return {
    x: Math.min(sx - r, sx - tw / 2), y: sy - r, w: Math.max(2 * r, tw), h: r * 0.98 + 7 + r,
  };
}

function drawPlaque(ctx, mine, d, sx, sy, r, label) {
  let txt = "", tw = 0;
  if (label) {
    ctx.font = plaqueFont(r);
    txt = plaqueText(d);
    tw = ctx.measureText(txt).width + 10;
  }
  const rect = label
    ? { x: Math.min(sx - r, sx - tw / 2), y: sy - r, w: Math.max(2 * r, tw), h: r * 0.98 + 7 + r }
    : { x: sx - r, y: sy - r, w: 2 * r, h: 2 * r };
  if (!mine(rect)) return;
  hexScreen(ctx, sx, sy, r);
  const grd = ctx.createLinearGradient(sx, sy - r, sx, sy + r);
  grd.addColorStop(0, d.color);
  grd.addColorStop(1, "rgba(10,14,20,.92)");
  ctx.fillStyle = grd;
  ctx.globalAlpha = 0.92;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = "#120d06";
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = "#e8c77a";
  ctx.stroke();
  const iy = sy - (label ? r * 0.08 : 0);
  const drawn = d.icon && hasIcon(d.icon)
    && drawIcon(ctx, d.icon, sx, iy, r * 1.05, { bg: d.color });
  if (!drawn) tentMark(ctx, sx, iy, r);
  if (!label) return;
  const ty = sy + r * 0.98;
  roundRect(ctx, sx - tw / 2, ty - 7, tw, 14, 7);
  ctx.fillStyle = "rgba(8,12,18,.92)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(232,199,122,.7)";
  ctx.stroke();
  ctx.fillStyle = "#f3e6c4";
  ctx.textAlign = "center";
  ctx.fillText(txt, sx, ty + 0.5);
}

// Tile yields: [people ≈12K | land 41%] under each footprint hex (not the city's own hex: its
// banner). They give way to the plaques and to each other; on phones only the five most populous
// hexes get one.
function drawPills(ctx, L, plaqueRects, obstacles) {
  const { m, cam, Rpx, onScreen, mine, colors } = L;
  if (Rpx < 18) return;
  const full = Rpx >= 30;
  const phone = cam.w <= 700;
  let tiles = m.tiles.filter((t) => !t.isCity);
  if (phone) tiles = [...tiles].sort((a, b) => (b.residents || 0) - (a.residents || 0)).slice(0, 5);
  const taken = [];
  for (const t of tiles) {
    const [sx, sy0] = cam.toScreen(t.x, t.y);
    if (!onScreen(sx, sy0, Rpx * 1.2)) continue;
    const sy = sy0 + Rpx * (m.placed.some((d) => d.cell === t.cell) ? 0.74 : 0.56);
    const W = pillWidth(ctx, t, full), h = full ? 16 : 13;
    const rect = { x: sx - W / 2 - 2, y: sy - h / 2 - 2, w: W + 4, h: h + 4 };
    const hit = (o) => overlaps(o, rect);
    if (taken.some(hit) || plaqueRects.some(hit)) continue;
    taken.push(rect);
    obstacles.push(rect);
    if (mine(rect)) pill(ctx, sx, sy, t, full, colors);
  }
}

// Resource sites of the metro: a label per hex (the biggest site, "+N" more). Each label tries a
// few spots around its hex (above, higher, below the yield pill) and takes the first one clear of
// the plaques, the city's banner and the labels already placed; with no clear spot the name is left
// out (the site keeps its ring, and the Resources list names it). The focused site is placed first
// and always shown.
function drawSiteLabels(ctx, L, obstacles) {
  const { m, g, cam, Rpx, onScreen, pass, banner, focusCell } = L;
  if (Rpx < 14) return;
  const cells = [...m.siteCells.keys()];
  if (focusCell >= 0 && m.siteCells.has(focusCell)) {
    cells.sort((a, b) => (b === focusCell) - (a === focusCell));
  }
  const pillH = Rpx >= 18 ? (Rpx >= 30 ? 16 : 13) : 0;
  for (const cell of cells) {
    const list = m.siteCells.get(cell);
    const [sx, sy0] = cam.toScreen(g.cx(cell), g.cy(cell));
    if (!onScreen(sx, sy0, 160)) continue;
    const top = list[0];
    const isCity = cell === m.city.cell;
    const name = clip(top.item.name || top.type?.name || "", Rpx >= 40 ? 26 : 16);
    const val = Rpx >= 30 ? resourceValue(top.item, top.type, compact) : "";
    const more = list.length > 1 ? ` +${list.length - 1}` : "";
    const W = siteLabelWidth(ctx, name, val, more), H = 17;
    const below = sy0 + Rpx * 0.56 + (pillH ? pillH / 2 + 2 : 0) + H / 2;
    const spots = isCity
      ? [sy0 + Rpx * 0.98, sy0 + Rpx * 0.98 + H + 3]
      : [sy0 - Rpx * 0.56, sy0 - Rpx * 0.56 - H - 3, below];
    const focused = cell === focusCell;
    const boxAt = (y) => ({ x: sx - W / 2 - 2, y: y - H / 2 - 2, w: W + 4, h: H + 4 });
    let sy = spots.find((y) => !obstacles.some((o) => overlaps(o, boxAt(y))));
    if (sy == null && focused) sy = spots[0];
    if (sy == null) continue;
    const box = boxAt(sy);
    obstacles.push(box);
    // A focused label forced onto the banner still goes over it: it is what the viewer is pointing
    // at.
    if (pass === "all" || (pass === "over") === (focused || !(banner && overlaps(box, banner)))) {
      siteLabel(ctx, sx, sy, name, val, more, top.type?.color || "#c9a45c", focused);
    }
  }
}

export function drawMarks(ctx, cam, pass, s) {
  const m = s.model;
  const g = s.app.w.grid;
  const Rpx = g.R * cam.scale;
  if (Rpx < 7) return;
  const onScreen = (sx, sy, pad) => sx > -pad && sy > -pad && sx < cam.w + pad && sy < cam.h + pad;
  ctx.textBaseline = "middle";
  const banner = s.banner(ctx, cam); // measured for the live view only
  // Draw this rect in this pass? Under the banner → the "under" pass; else the "over" pass; "all"
  // draws both.
  const mine = (rect) => pass === "all"
    || (pass === "under") === !!(banner && overlaps(rect, banner));
  const L = {
    m, g, cam, Rpx, onScreen, mine, pass, banner, focusCell: s.focusCell, colors: s.colors,
  };
  // The plaques' screen rects (with the label) and the open city's banner are the obstacles the
  // site labels keep clear of.
  const obstacles = banner
    ? [{ x: banner.x - 2, y: banner.y - 2, w: banner.w + 4, h: banner.h + 4 }] : [];
  // The plaques are laid out first (they win every collision).
  const plaques = collectPlaques(m, g, cam, Rpx, onScreen);
  const plaqueRects = plaques.map(([d, sx, sy, r, label]) => plaqueRect(ctx, d, sx, sy, r, label));
  drawPills(ctx, L, plaqueRects, obstacles);
  for (const q of plaques) drawPlaque(ctx, mine, ...q);
  obstacles.push(...plaqueRects);
  drawSiteLabels(ctx, L, obstacles);
}

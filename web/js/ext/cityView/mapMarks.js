// The City View's marks (screen space): tile-yield pills, district plaques and site labels, laid
// out together so they keep clear of each other and of the open city's banner. Live, they draw in
// two passes around the banners (render/banners.js runs between overlay z < 100 and z >= 100):
// whatever overlaps the open city's banner goes under it (z 8), everything else over the faded
// neighbour banners (z 120), so no other city's plate can bury the metro. Share images keep a
// single pass under all banners (they only take overlays below z 100).
//
//   drawMarks(ctx, cam, pass, s) s = {app, model, focusCell, banner, colors}; pass = "under" |
//   "over" | "all"
import { compact } from "./fmt.js";
import { resourceValue } from "./values.js";
import { clip, overlaps } from "./mapShapes.js";
import { pill, pillWidth, siteLabel, siteLabelWidth } from "./mapLabels.js";
import { collectPlaques, drawPlaque, plaqueRect } from "./mapPlaques.js";

// Tile yields: [people ≈12K | land 41%] under each footprint hex (not the city's own hex: its
// banner). They give way to the plaques and to each other; on phones only the five most populous
// hexes get one.
function drawPills(ctx, L, plaqueRects, obstacles) {
  const { m, cam, Rpx, onScreen, mine, colors } = L;
  if (Rpx < 18) {
    return;
  }
  const full = Rpx >= 30;
  const phone = cam.w <= 700;
  let tiles = m.tiles.filter((t) => !t.isCity);
  if (phone) {
    tiles = [...tiles].sort((a, b) => (b.residents || 0) - (a.residents || 0)).slice(0, 5);
  }
  const taken = [];
  for (const t of tiles) {
    const [sx, sy0] = cam.toScreen(t.x, t.y);
    if (!onScreen(sx, sy0, Rpx * 1.2)) {
      continue;
    }
    const sy = sy0 + Rpx * (m.placed.some((d) => d.cell === t.cell) ? 0.74 : 0.56);
    const W = pillWidth(ctx, t, full), h = full ? 16 : 13;
    const rect = { x: sx - W / 2 - 2, y: sy - h / 2 - 2, w: W + 4, h: h + 4 };
    const hit = (o) => overlaps(o, rect);
    if (taken.some(hit) || plaqueRects.some(hit)) {
      continue;
    }
    taken.push(rect);
    obstacles.push(rect);
    if (mine(rect)) {
      pill(ctx, sx, sy, t, full, colors);
    }
  }
}

// The height of the yield pill at this zoom: none when the hex is small, taller when large.
function pillHeight(Rpx) {
  if (Rpx < 18) {
    return 0;
  }
  return Rpx >= 30 ? 16 : 13;
}

// Resource sites of the metro: a label per hex (the biggest site, "+N" more). Each label tries a
// few spots around its hex (above, higher, below the yield pill) and takes the first one clear of
// the plaques, the city's banner and the labels already placed; with no clear spot the name is left
// out (the site keeps its ring, and the Resources list names it). The focused site is placed first
// and always shown.
function drawSiteLabels(ctx, L, obstacles) {
  const { m, g, cam, Rpx, onScreen, pass, banner, focusCell } = L;
  if (Rpx < 14) {
    return;
  }
  const cells = [...m.siteCells.keys()];
  if (focusCell >= 0 && m.siteCells.has(focusCell)) {
    cells.sort((a, b) => (b === focusCell) - (a === focusCell));
  }
  const pillH = pillHeight(Rpx);
  for (const cell of cells) {
    const list = m.siteCells.get(cell);
    const [sx, sy0] = cam.toScreen(g.cx(cell), g.cy(cell));
    if (!onScreen(sx, sy0, 160)) {
      continue;
    }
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
    if (sy == null && focused) {
      sy = spots[0];
    }
    if (sy == null) {
      continue;
    }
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
  if (Rpx < 7) {
    return;
  }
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
  for (const q of plaques) {
    drawPlaque(ctx, mine, ...q);
  }
  obstacles.push(...plaqueRects);
  drawSiteLabels(ctx, L, obstacles);
}

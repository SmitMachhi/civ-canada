// The card's city banners: the capital and the largest cities, each plate painted by the app's
// banner renderer (render/banner/) at K, so its letters read on a link preview.
//
// The app's own placement (render/banner/place.js) is made for a screen: at this size its plates
// stack three rows high. The card places its few plates itself, south first. A plate hangs to the
// left of its pointer and, where that touches a plate already placed, rises on a leader line.
// Sizes here are css px of the banner pass (card px / K).
import { CARD_W, K, toCard } from "./frame.js";

const CITIES = 3; // the largest cities shown beside the capital
const EDGE = 16 / K; // plates keep this far from the card's sides
const INSET = 24 / K; // the pointer's distance from the plate's end (the app's minimum, 9 px)
const RISE = 24 / K; // the plate's foot above the city
const GAP = 8 / K; // clear space between two plates
const STEP = 8 / K; // a blocked plate rises by this much at a time...
const MAX_LIFT = 96 / K; // ...up to this far

/** The capital, then the CITIES most populous others (state.cities is sorted by population). */
export function cardCities(cities, isCapital) {
  const cap = cities.find(isCapital);
  const rest = cities.filter((c) => c !== cap && c.cell != null).slice(0, CITIES);
  return [cap, ...rest].filter(Boolean);
}

const near = (p, b) => b.x < p.x + p.width + GAP && p.x < b.x + b.width + GAP
  && b.y < p.y + p.height + GAP && p.y < b.y + b.height + GAP;

/** A free place for a plate of `width` x `height` over the city at (sx, sy), or null. */
function place(placed, sx, sy, width, height) {
  const cssW = CARD_W / K;
  const x = Math.round(Math.max(EDGE, Math.min(cssW - EDGE - width, sx + INSET - width)));
  const ptr = Math.max(INSET, Math.min(width - INSET, sx - x));
  for (let lift = 0; lift <= MAX_LIFT; lift += STEP) {
    const p = { x, y: Math.round(sy - RISE - height - lift), width, height, ptr, lift, sx, sy };
    if (!placed.some((q) => near(q, p))) {
      return p;
    }
  }
  return null;
}

/**
 * Paint the banners on the card. mods: {measure, paintBanner, leader, LAYOUTS, isCapital} from
 * the app. Returns the plates in card px: [{name, x, y, w, h}], and the names left out.
 */
export function paintBanners(ctx, app, f, mods) {
  const { w, state, data } = app;
  const L = mods.LAYOUTS.compact; // the plate the app uses at national zoom
  ctx.save();
  ctx.setTransform(K, 0, 0, K, 0, 0);
  const todo = cardCities(state.cities, mods.isCapital).map((city) => {
    const [px, py] = toCard(f, w.grid.cx(city.cell), w.grid.cy(city.cell));
    const m = mods.measure(ctx, city, data.nation.yields, data.nation, L);
    return { city, sx: px / K, sy: py / K, m };
  }).sort((a, b) => b.sy - a.sy);
  const placed = [], left = [];
  for (const t of todo) {
    const p = place(placed, t.sx, t.sy, Math.ceil(t.m.plateW), L.h);
    if (p) {
      placed.push({ ...p, city: t.city, m: t.m });
    } else {
      left.push(t.city.name);
    }
  }
  placed.filter((p) => p.lift > 0).forEach((p) => mods.leader(ctx, p));
  for (const p of placed) {
    const col = w.provinceColor[w.raw.owner[p.city.cell]] || [190, 190, 190];
    const flags = { selected: false, showYields: false, ptr: p.ptr };
    ctx.save();
    mods.paintBanner(ctx, p.x, p.y, p.width, p.m, L, col, flags);
    ctx.restore();
  }
  ctx.restore();
  const plates = placed.map((p) => ({
    name: p.city.name, x: p.x * K, y: p.y * K, w: p.width * K, h: p.height * K,
  }));
  return { plates, left };
}

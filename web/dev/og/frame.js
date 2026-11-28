// The card's view of the map: the country across the whole width, its southern tip near the foot,
// the high Arctic off the top. The map is the app's own drawStatic (render/map.js) at K device px
// per css px, so its lines and names are drawn K times their on-screen size.
export const CARD_W = 1200;
export const CARD_H = 630;
// The app's 18 px city plate comes out 48 px high and its smallest letters (8.4 px) over 22 px.
export const K = 8 / 3;
const SIDE = 16; // px of sea beside the westernmost and easternmost land
const SOUTH = 40; // px below the southern tip: room for the caption beside southern Ontario

/** The frame for the land's box (main/home.js landBox, km): px per km and its top-left in km. */
export function cardFrame(land) {
  const d = (CARD_W - 2 * SIDE) / (land.x1 - land.x0);
  return { d, x0: land.x0 - SIDE / d, y0: land.y1 + (SOUTH - CARD_H) / d };
}

/** Card px of the world point (x, y) km. */
export const toCard = (f, x, y) => [(x - f.x0) * f.d, (y - f.y0) * f.d];

/** Is the whole frame inside the world rectangle (no off-world fog in the picture)? */
export const insideWorld = (f, world) => f.x0 >= 0 && f.y0 >= 0
  && f.x0 + CARD_W / f.d <= world.width && f.y0 + CARD_H / f.d <= world.height;

/**
 * Paint the terrain map over the whole card: no lens, the app's layers, no edge mist, and no
 * province names (the plates would cut them).
 */
export function paintMap(ctx, app, f, drawStatic) {
  const vp = {
    x0: f.x0, y0: f.y0, x1: f.x0 + CARD_W / f.d, y1: f.y0 + CARD_H / f.d,
    s: f.d / K, dpr: K, cssW: CARD_W / K, cssH: CARD_H / K,
  };
  ctx.save();
  drawStatic(ctx, vp, app.w, {
    lens: null, showResources: app.state.showResources, edgeFog: false, labels: false, app,
    snapshot: true,
    layers: app.staticLayers().filter((l) => l.snapshot !== false),
  });
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

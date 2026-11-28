// The home view: the land's bounding box framed in the visible area (below the top bar, above the
// mobile dock), with extra room left and right so the coastal city banners (~120 px, centred on
// the city) are not clipped. URL zoom levels are relative to its scale.
import { dockState, visibleArea } from "./framing.js";

const HOME_M = 190; // fallback frame if the world has no owned cells: world.json margin is 200 km
const HOME_PAD_X = 92;
const HOME_PAD_Y = 26;

export function landBox(w, world) {
  const g = w.grid, own = w.raw.owner;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < g.size; i++) {
    if (!(own[i] >= 0)) {
      continue;
    }
    const x = g.cx(i), y = g.cy(i);
    if (x < x0) {
      x0 = x;
    }
    if (x > x1) {
      x1 = x;
    }
    if (y < y0) {
      y0 = y;
    }
    if (y > y1) {
      y1 = y;
    }
  }
  if (!Number.isFinite(x0)) {
    return { x0: HOME_M, y0: HOME_M, x1: world.width - HOME_M, y1: world.height - HOME_M };
  }
  return { x0: x0 - g.R, y0: y0 - g.R, x1: x1 + g.R, y1: y1 + g.R };
}

// Portrait phones: the whole country would be a thin strip between bands of fog, so the home view
// starts PORTRAIT_ZOOM closer in (the country fills the width) and zooming out stops sooner.
const isPortraitPhone = (cam) => cam.w <= 700 && cam.h > cam.w * 1.15;
const PORTRAIT_ZOOM = 1.3;

// The scale that frames the whole land in area a.
export function fitIn(c, a, padFrac = 0.1) {
  const lb = c.landBox;
  const padX = Math.min(HOME_PAD_X, (a.x1 - a.x0) * padFrac);
  const s = Math.min((a.x1 - a.x0 - 2 * padX) / (lb.x1 - lb.x0),
    (a.y1 - a.y0 - 2 * HOME_PAD_Y) / (lb.y1 - lb.y0));
  return s > 0 && Number.isFinite(s) ? s : c.cam.scale || 1;
}

/** The scale that frames the whole land in the visible area (URL zoom levels are relative). */
export const fitScale = (c) => fitIn(c, visibleArea(c, false, false));

// The furthest zoom-out allowed: a bit beyond the home view, and always far enough that the whole
// country fits beside open docks (an advisor dashboard at 1024 px leaves only ~560 px of map).
export function updateMinScale(c, fs = fitScale(c)) {
  const base = fs * (isPortraitPhone(c.cam) ? 0.9 : 0.6);
  const d = dockState(c);
  const docked = d.open ? fitIn(c, visibleArea(c, false, d), 0.08) * 0.9 : Infinity;
  c.cam.minScale = Math.min(base, docked);
}

/** Centre and scale of the home view. */
export function homeView(c) {
  const { cam, landBox: lb } = c;
  const fs = fitScale(c);
  const s = isPortraitPhone(cam) ? fs * PORTRAIT_ZOOM : fs; // URL zoom stays relative to fs
  const a = visibleArea(c, false, false);
  const cx = (lb.x0 + lb.x1) / 2, cy = (lb.y0 + lb.y1) / 2;
  // Put the land's centre in the middle of the visible area, not of the whole canvas.
  return {
    x: cx - ((a.x0 + a.x1) / 2 - cam.w / 2) / s, y: cy - ((a.y0 + a.y1) / 2 - cam.h / 2) / s,
    s, fs,
  };
}

function home(c) {
  const { cam } = c;
  if (!(cam.w > 160 && cam.h > 160)) {
    return false; // hidden or still being laid out
  }
  const h = homeView(c);
  cam.stop();
  cam.scale = h.s;
  cam.fitScale = h.fs;
  updateMinScale(c, h.fs);
  cam.x = h.x;
  cam.y = h.y;
  return true;
}

export function resize(c) {
  const { cam, canvas } = c;
  c.dpr = window.devicePixelRatio || 1;
  const cw = Math.max(1, innerWidth), ch = Math.max(1, innerHeight);
  canvas.width = Math.round(cw * c.dpr);
  canvas.height = Math.round(ch * c.dpr);
  cam.resize(cw, ch);
  // Keep refitting until the user has moved the map (the first layout may be tiny or hidden).
  if (!c.userMoved || !(cam.scale > 0)) {
    home(c);
  } else {
    updateMinScale(c);
  }
  c.requestDraw();
  c.events.emit("resize", { w: cam.w, h: cam.h, dpr: c.dpr });
}

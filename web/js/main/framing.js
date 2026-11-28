// Camera framing: the part of the screen the map really has (top bar, docks, panel or bottom
// sheet), flights that land a point or box in it, and keeping the map readable as docks change.
import { hideTooltip } from "../ui/tooltip.js";
import { fitIn, fitScale, homeView, updateMinScale } from "./home.js";

const PANEL_W = 394; // city panel width + margins (css #city-panel)
const TOPBAR_H = 40;
export const isMobile = () => matchMedia("(max-width: 700px)").matches;

// The part of the screen not covered by the top bar, the docks (app.ui.dock) and an open panel /
// bottom sheet (css px). Open docks always count (an extension's dashboard covers the map whether
// or not a panel is open); only the home fit calls visibleArea(c, false, false), so URL zoom
// levels stay comparable.
const panelShown = (c) => !!c.panelEl && !c.panelEl.hidden;
export const NO_DOCKS = { l: 0, r: 0, open: false };
export const dockState = (c) => (c.ui
  ? {
    l: c.ui.dockWidth("left") || 0, r: c.ui.dockWidth("right") || 0,
    open: !!(c.ui.isDockOpen("left") || c.ui.isDockOpen("right")),
  }
  : NO_DOCKS);

// `docks`: true = the docks as they are now, false = none, or a dockState()-shaped object.
export function visibleArea(c, panelOpen = panelShown(c), docks = true) {
  const { cam } = c;
  const d = docks === true ? dockState(c) : docks || NO_DOCKS;
  if (isMobile()) {
    const sheet = panelOpen || d.open;
    return { x0: 0, y0: TOPBAR_H, x1: cam.w, y1: sheet ? cam.h * 0.45 : cam.h - 56 };
  }
  const dl = d.l, dr = d.r;
  const x1 = cam.w - dr - (panelOpen && cam.w > 760 ? PANEL_W : 0);
  return { x0: Math.min(dl, x1 - 100), y0: TOPBAR_H, x1, y1: cam.h };
}

// Docks opening, closing or changing width change the usable map area. Unless something is
// already flying the camera (an extension framing its own view right after docking), keep the map
// readable:
//  * from the home view (or a view this function framed), fit the whole land into what is left,
//    and go back home when the last dock closes;
//  * otherwise keep whatever was in the middle of the usable area in the middle (on phones this
//    lifts the map above the bottom sheet).
export function onDocksChanged(c) {
  const { cam, landBox: lb } = c;
  const prevD = c.lastDocks, now = dockState(c);
  c.lastDocks = now;
  if (prevD.l === now.l && prevD.r === now.r && prevD.open === now.open) {
    return;
  }
  updateMinScale(c);
  if (cam.moving || !(cam.w > 160 && cam.h > 160) || !(cam.scale > 0)) {
    return;
  }
  const panel = panelShown(c);
  const a = visibleArea(c, panel, now);
  const acx = (a.x0 + a.x1) / 2, acy = (a.y0 + a.y1) / 2;
  if (!c.userMoved || c.dockFramed) {
    if (now.open) {
      const h = homeView(c);
      const fit = fitIn(c, a, 0.08);
      const s = cam.clampScale(Math.min(h.s, fit));
      const cx = (lb.x0 + lb.x1) / 2, cy = (lb.y0 + lb.y1) / 2;
      cam.flyTo(cx - (acx - cam.w / 2) / s, cy - (acy - cam.h / 2) / s, s, 450);
      c.userMoved = true;
      c.dockFramed = true;
    } else if (c.dockFramed) {
      const h = homeView(c);
      cam.flyTo(h.x, h.y, h.s, 450);
      c.userMoved = false;
      c.dockFramed = false;
    }
  } else {
    const p = visibleArea(c, panel, prevD);
    const [wx, wy] = cam.toWorld((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2);
    const s = cam.scale;
    cam.flyTo(wx - (acx - cam.w / 2) / s, wy - (acy - cam.h / 2) / s, s, 350);
  }
  c.requestDraw();
}

/** The user moved the map: the link catches up and the view is no longer the docks' framing. */
export function moved(c) {
  c.userMoved = true;
  c.dockFramed = false;
  hideTooltip();
  c.url.schedule();
}

// Fly so that world point (x, y) lands in the middle of the visible area at scale s.
export function flyToVisible(c, x, y, s, ms = 750) {
  const { cam } = c;
  updateMinScale(c);
  s = cam.clampScale(s);
  hideTooltip();
  const a = visibleArea(c);
  const vx = (a.x0 + a.x1) / 2, vy = (a.y0 + a.y1) / 2;
  cam.flyTo(x - (vx - cam.w / 2) / s, y - (vy - cam.h / 2) / s, s, ms);
  c.userMoved = true;
  c.dockFramed = false;
  c.requestDraw();
}

export function focusCity(c, city) {
  const s = Math.min(c.cam.maxScale, Math.max(c.cam.scale, 0.8));
  flyToVisible(c, c.w.grid.cx(city.cell), c.w.grid.cy(city.cell), s);
}

function provinceBox(c, idx) {
  if (c.provinceBoxes.has(idx)) {
    return c.provinceBoxes.get(idx);
  }
  const { w } = c;
  const g = w.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < g.size; i++) {
    if (w.raw.owner[i] !== idx) {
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
  const box = Number.isFinite(x0)
    ? { x0: x0 - g.R, y0: y0 - g.R, x1: x1 + g.R, y1: y1 + g.R } : null;
  c.provinceBoxes.set(idx, box);
  return box;
}

// Frame a km rectangle in the visible area, with extra css-px padding on each side. Returns the
// target scale.
export function fitBounds(c, x0, y0, x1, y1, {
  padLeft = 24, padRight = 24, padTop = 24, padBottom = 24, maxScale = c.cam.maxScale, ms = 750,
} = {}) {
  const { cam } = c;
  hideTooltip();
  updateMinScale(c);
  const a = visibleArea(c);
  const ax0 = a.x0 + padLeft, ax1 = a.x1 - padRight, ay0 = a.y0 + padTop, ay1 = a.y1 - padBottom;
  const bw = Math.max(1e-6, x1 - x0), bh = Math.max(1e-6, y1 - y0);
  let s = Math.min(Math.max(20, ax1 - ax0) / bw, Math.max(20, ay1 - ay0) / bh);
  s = cam.clampScale(Math.min(maxScale, s));
  const vx = (ax0 + ax1) / 2, vy = (ay0 + ay1) / 2;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  cam.flyTo(cx - (vx - cam.w / 2) / s, cy - (vy - cam.h / 2) / s, s, ms);
  c.userMoved = true;
  c.dockFramed = false;
  c.requestDraw();
  return s;
}

export function focusProvince(c, idx) {
  const b = provinceBox(c, idx);
  if (!b) {
    return;
  }
  const a = visibleArea(c, true);
  const pad = 36;
  const s = Math.min((a.x1 - a.x0 - 2 * pad) / (b.x1 - b.x0),
    (a.y1 - a.y0 - 2 * pad) / (b.y1 - b.y0));
  const fly = Math.min(2.2, Math.max(fitScale(c), s * 0.85)); // a little context around it
  flyToVisible(c, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, fly);
}

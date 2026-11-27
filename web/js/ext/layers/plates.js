// Name plates under the forts (major ones, close in) and wonders, laid out together in one pass
// (wonders first, by rank), so no two overlap; each keeps clear of where city banners stand and, in
// the City View, of the hexes that hold a district plaque.
import { drawPlaque } from "../../render/art/sites.js";
import { siteSize } from "./model.js";

export const inVp = (it, vp, padKm) => it.x > vp.x0 - padKm && it.x < vp.x1 + padKm
  && it.y > vp.y0 - padKm && it.y < vp.y1 + padKm;

// Screen rects (css px) where banner plates stand: a box above each sizeable city tile. Banners are
// drawn over the static map every frame and depend on hover, so this is a conservative stand-in
// rather than their exact boxes.
function bannerRects(m, o, vp) {
  const out = [];
  const floor = o.Rpx < 40 ? 1e5 : o.Rpx < 70 ? 4e4 : 0;
  const pad = 2 * m.w.grid.R;
  for (const [cell, city] of m.w.cityByCell) {
    if (!(city.population >= floor)) continue;
    const x = m.w.grid.cx(cell), y = m.w.grid.cy(cell);
    if (x < vp.x0 - pad || x > vp.x1 + pad || y < vp.y0 - pad || y > vp.y1 + pad) continue;
    const [sx, sy] = o.toScreen(x, y);
    const half = Math.min(110, 40 + String(city.name || "").length * 4);
    out.push([sx - half, sy - o.Rpx * 0.75 - (o.Rpx > 24 ? 52 : 30), sx + half, sy - o.Rpx * 0.35]);
  }
  return out;
}

function districtCells(app) {
  const mm = app?.cityView?.city ? app.cityView.model : null;
  const out = new Set();
  if (!mm) return out;
  for (const d of mm.placed || []) if (d && d.cell != null) out.add(d.cell);
  if ((mm.inCity || []).length && mm.city?.cell != null) out.add(mm.city.cell);
  return out;
}

// In the City View, the open metro's hexes carry district plaques, yield chips and site labels
// (drawn over the map each frame), so no fort or wonder plate may stand on them: the dock lists
// those sites instead.
function cityViewRects(app, o) {
  const out = [];
  const mm = app?.cityView?.city ? app.cityView.model : null;
  for (const t of mm?.tiles || []) {
    if (t?.x == null || t?.y == null) continue;
    const [hx, hy] = o.toScreen(t.x, t.y);
    out.push([hx - o.Rpx * 0.95, hy - o.Rpx, hx + o.Rpx * 0.95, hy + o.Rpx * 1.05]);
  }
  return out;
}

// Name plates under the sites (screen space), skipping any that would overlap one already placed
// or a banner.
function plaques(ctx, vp, o, list, m, app) {
  o.screen();
  const busy = districtCells(app);
  const placed = bannerRects(m, o, vp);
  placed.push(...cityViewRects(app, o));
  const scale = Math.min(1.2, 0.85 + o.Rpx / 200);
  const g = m.w.grid;
  for (const it of list) {
    if (!inVp(it, vp, 0)) continue;
    if (busy.size && (busy.has(it.drawCell) || busy.has(g.cellAt(it.x, it.y)))) continue;
    const [sx, sy] = o.toScreen(it.x, it.y);
    const size = siteSize(it, o.Rpx);
    const text = it.data.short || it.data.name || "";
    if (!text) continue;
    const kind = it.kind === "fort" ? "fort" : it.wkind;
    const y = sy + size * 0.42;
    const box = drawPlaque(ctx, text, sx, y, { kind, scale, measureOnly: true });
    if (placed.some((p) => box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3])) {
      continue;
    }
    placed.push(box);
    drawPlaque(ctx, text, sx, y, { kind, scale });
  }
  o.world();
}

export function platesLayer(m, on, app, wonders, forts) {
  const cvKey = () => {
    const cv = app?.cityView;
    const city = cv?.city;
    if (!city) return "";
    const mm = cv.model;
    return `${city.id}:${(mm?.placed || []).length}:${(mm?.inCity || []).length}`;
  };
  return {
    id: "plates", z: 68, minRpx: 30,
    visible: () => (!!on.wonders && m.wonders.length > 0)
      || (!!on.military && m.installations.length > 0),
    sig: () => `v${m.version}|${on.wonders ? 1 : 0}${on.military ? 1 : 0}|${cvKey()}`,
    draw(ctx, vp, w, o) {
      const list = [];
      if (on.wonders) list.push(...wonders.list(o.Rpx));
      if (on.military && o.Rpx >= 60) {
        list.push(...forts.list(o.Rpx).filter((it) => it.tier === "major"));
      }
      if (list.length) plaques(ctx, vp, o, list, m, app);
    },
  };
}

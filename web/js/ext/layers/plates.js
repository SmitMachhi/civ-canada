// Name plates under the forts (major ones, close in) and wonders, laid out together in one pass
// (wonders first, by rank), so no two overlap; each keeps clear of where city banners stand and, in
// the City View, of the hexes that hold a district plaque.
import { drawPlaque } from "../../render/art/sites.js";
import { siteSize } from "./model.js";
import { rankLimit } from "../../render/banners.js";
import { measure } from "../../render/banner/measure.js";
import { LAYOUTS, POINTER, TAB_H } from "../../render/banner/style.js";

export const inVp = (it, vp, padKm) => it.x > vp.x0 - padKm && it.x < vp.x1 + padKm
  && it.y > vp.y0 - padKm && it.y < vp.y1 + padKm;

// Screen rects (css px) where banner plates stand, from the banners' own rule and measures
// (render/banners.js): the most populous cities in view up to its rank limit, each plate at its
// measured width with its yield row and type tab, centred over the city. Banners are drawn over
// the static map every frame (a blocked one may slide half its width), so this is a stand-in for
// their exact boxes.
function bannerRects(ctx, m, o, vp, app) {
  const out = [];
  const g = m.w.grid, pad = 2 * g.R, nation = app?.data?.nation ?? null;
  // No nation file (the dev gallery passes no app): no banner rule, so no banners to keep clear of.
  if (!nation?.banners) {
    return out;
  }
  const cities = app?.data?.cities
    ?? [...m.w.cityByCell.values()].sort((a, b) => b.population - a.population);
  const tiered = o.Rpx > 24, L = LAYOUTS.full; // plates show from Rpx 30: full banners
  const h = L.h + (tiered ? L.yieldH - 2 + TAB_H : 0) + POINTER;
  let rank = 0;
  for (const city of cities) {
    const x = g.cx(city.cell), y = g.cy(city.cell);
    if (city.cell == null || x < vp.x0 - pad || x > vp.x1 + pad || y < vp.y0 - pad
        || y > vp.y1 + pad) {
      continue;
    }
    if (rank++ >= rankLimit(o.Rpx, nation)) {
      break;
    }
    const mm = measure(ctx, city, nation?.yields, nation, L);
    const half = (tiered ? Math.max(mm.plateW, mm.tierW + 12) : mm.plateW) / 2 + 6;
    const [sx, sy] = o.toScreen(x, y);
    const foot = sy - Math.max(10, o.Rpx * 0.55) + POINTER;
    out.push([sx - half, foot - h - 4, sx + half, foot + 2]);
  }
  return out;
}

function districtCells(app) {
  const mm = app?.cityView?.city ? app.cityView.model : null;
  const out = new Set();
  if (!mm) {
    return out;
  }
  for (const d of mm.placed || []) {
    if (d && d.cell != null) {
      out.add(d.cell);
    }
  }
  if ((mm.inCity || []).length && mm.city?.cell != null) {
    out.add(mm.city.cell);
  }
  return out;
}

// In the City View, the open metro's hexes carry district plaques, yield chips and site labels
// (drawn over the map each frame), so no fort or wonder plate may stand on them: the dock lists
// those sites instead.
function cityViewRects(app, o) {
  const out = [];
  const mm = app?.cityView?.city ? app.cityView.model : null;
  for (const t of mm?.tiles || []) {
    if (t?.x == null || t?.y == null) {
      continue;
    }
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
  const placed = bannerRects(ctx, m, o, vp, app);
  placed.push(...cityViewRects(app, o));
  const scale = Math.min(1.2, 0.85 + o.Rpx / 200);
  const g = m.w.grid;
  for (const it of list) {
    if (!inVp(it, vp, 0)) {
      continue;
    }
    if (busy.size && (busy.has(it.drawCell) || busy.has(g.cellAt(it.x, it.y)))) {
      continue;
    }
    const [sx, sy] = o.toScreen(it.x, it.y);
    const size = siteSize(it, o.Rpx);
    const text = it.data.short || it.data.name || "";
    if (!text) {
      continue;
    }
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
    if (!city) {
      return "";
    }
    const mm = cv.model;
    return `${city.id}:${(mm?.placed || []).length}:${(mm?.inCity || []).length}`;
  };
  return {
    id: "plates", z: 82, minRpx: 30,
    visible: () => (!!on.wonders && (m.wonders.length > 0 || m.landmarks.length > 0))
      || (!!on.military && m.installations.length > 0),
    sig: () => `v${m.version}|${on.wonders ? 1 : 0}${on.military ? 1 : 0}|${cvKey()}`,
    draw(ctx, vp, w, o) {
      const list = [];
      if (on.wonders) {
        list.push(...wonders.list(o.Rpx));
      }
      if (on.military && o.Rpx >= 60) {
        list.push(...forts.list(o.Rpx).filter((it) => it.tier === "major"));
      }
      if (list.length) {
        plaques(ctx, vp, o, list, m, app);
      }
    },
  };
}

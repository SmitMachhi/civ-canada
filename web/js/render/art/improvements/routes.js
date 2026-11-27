// Trade routes: mode styles, arcs between cities, prepared routes and their widths.
import { clamp } from "./roads.js";

/**
 * Per freight mode: line colour (saturated, to read on any terrain over a parchment halo), dash
 * pattern (in line widths; null = solid), marker kind and a label.
 */
export const MODE_STYLE = {
  truck: { color: "#ee8a1e", dash: [2.4, 1.1], marker: "cart", label: "Truck" },
  rail: { color: "#d2402f", dash: [3.2, 0.9], marker: "rail", label: "Rail" },
  water: { color: "#1f8ad2", dash: [2.4, 1.1], marker: "boat", label: "Water" },
  air: { color: "#18a99a", dash: [1.4, 1.2], marker: "plane", label: "Air" },
  multiple: { color: "#9b4fd0", dash: [2.4, 1.1], marker: "cart", label: "Multiple modes" },
  pipeline: { color: "#3a3430", dash: null, dots: "#f0a830", marker: "barrel", label: "Pipeline" },
  other: { color: "#7d7466", dash: [1.6, 1.4], marker: "cart", label: "Other / unknown" },
};

export const TOP_ROUTES = 10; // drawn wider and fully opaque; the rest thinner and lighter

/**
 * The arc between two hexes as the map draws it (world km): a quadratic curve from the west end,
 * bowing by `bow` (a signed fraction of the chord; positive = north). Exported so an advisor can
 * draw the same geometry.
 *   routeArc(grid, cellA, cellB, bow) → {pts: Float64Array [x,y,…], path: Path2D, ends: [ax, ay,
 *   bx, by], len, bbox}
 */
export function routeArc(grid, ca, cb, bow = 0.16) {
  let ax = grid.cx(ca), ay = grid.cy(ca), bx = grid.cx(cb), by = grid.cy(cb);
  if (bx < ax) {
    [ax, ay, bx, by] = [bx, by, ax, ay];
  }
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
  const nx = dy / d, ny = -dx / d; // left of west→east: up on the map
  const qx = (ax + bx) / 2 + nx * bow * d, qy = (ay + by) / 2 + ny * bow * d;
  const N = 32;
  const pts = new Float64Array((N + 1) * 2);
  for (let k = 0; k <= N; k++) {
    const t = k / N, u = 1 - t;
    pts[2 * k] = u * u * ax + 2 * u * t * qx + t * t * bx;
    pts[2 * k + 1] = u * u * ay + 2 * u * t * qy + t * t * by;
  }
  let len = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < pts.length; k += 2) {
    if (k) {
      len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
    }
    x0 = Math.min(x0, pts[k]);
    x1 = Math.max(x1, pts[k]);
    y0 = Math.min(y0, pts[k + 1]);
    y1 = Math.max(y1, pts[k + 1]);
  }
  const path = new Path2D();
  path.moveTo(ax, ay);
  path.quadraticCurveTo(qx, qy, bx, by);
  return { pts, path, ends: [ax, ay, bx, by], len, bbox: [x0, y0, x1, y1] };
}

/** How many of an arc's samples fall on foreign (fogged) land or off the map. */
function abroad(w, pts) {
  let n = 0;
  for (let k = 0; k < pts.length; k += 2) {
    const c = w.grid.cellAt(pts[k], pts[k + 1]);
    if (c < 0 || w.raw.owner[c] === -2) {
      n++;
    }
  }
  return n;
}

/**
 * trade.json → [{route, a, b, pts: Float64Array [x,y,…] (a sampled arc), path, ends, len, bbox,
 * weight, top, bow, style}], biggest first. Each route is drawn as a gentle arc between its two
 * anchor cities (trade.json zones[].anchor.cell), like a caravan route on a strategy map: arcs
 * keep the routes legible where a road-following drawing would bundle them along the same
 * highways. Routes that share an anchor fan out (alternating sides, growing bow by rank) so they
 * leave it as a spray rather than a single wedge; a route bows to the other side when fewer of
 * that arc's hexes are foreign land (so east-west arcs stay over Canada, not the fogged United
 * States). The arc is not data: CFAF assigns no route.
 */
export function prepareRoutes(w, trade) {
  const { grid } = w;
  const zones = new Map((trade?.zones || []).map((z) => [z.id, z]));
  // rank and width by the value of the published cells (trade.json rule): a withheld total
  // (value_mcad null) still has published_mcad
  const list = [...(trade?.routes || [])].sort((p, q) => q.published_mcad - p.published_mcad);
  const vmax = Math.max(1, ...list.map((r) => r.published_mcad));
  const seen = new Map(); // anchor cell → routes so far
  const routes = [];
  for (const r of list) {
    const za = zones.get(r.a), zb = zones.get(r.b);
    const ca = za?.anchor?.cell;
    const cb = zb?.anchor?.cell;
    if (ca == null || cb == null || ca === cb) {
      continue;
    }
    const ia = seen.get(ca) || 0, ib = seen.get(cb) || 0;
    seen.set(ca, ia + 1);
    seen.set(cb, ib + 1);
    const idx = Math.max(ia, ib);
    let bow = (idx % 2 ? -1 : 1) * Math.min(0.42, 0.12 + 0.08 * Math.ceil(idx / 2));
    let arc = routeArc(grid, ca, cb, bow);
    const flip = routeArc(grid, ca, cb, -bow);
    if (abroad(w, flip.pts) < abroad(w, arc.pts)) {
      [arc, bow] = [flip, -bow];
    }
    routes.push({
      route: r, a: za || null, b: zb || null, ...arc, bow,
      weight: Math.sqrt(r.published_mcad / vmax), top: routes.length < TOP_ROUTES,
      style: MODE_STYLE[r.top_mode] || MODE_STYLE.other,
    });
  }
  return routes;
}

/** Route line width in css px at a zoom. */
export function routeWidth(rt, Rpx) {
  const base = clamp(1.3 + Rpx * 0.04, 1.4, 3.8);
  return base * (rt.top ? 1.1 + 1.0 * rt.weight : 0.55 + 0.5 * rt.weight);
}

// Point at fraction t along the polyline.
export function along(pts, len, t) {
  let goal = len * t;
  for (let k = 2; k < pts.length; k += 2) {
    const l = Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
    if (goal <= l || k === pts.length - 2) {
      const f = l ? Math.min(1, goal / l) : 0;
      return [pts[k - 2] + (pts[k] - pts[k - 2]) * f, pts[k - 1] + (pts[k + 1] - pts[k - 1]) * f];
    }
    goal -= l;
  }
  return [pts[0], pts[1]];
}

export const MARKER_EVERY_PX = 240; // one medallion per this much route on screen (up to 4)

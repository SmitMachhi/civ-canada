// Drawing trade routes (glowing arcs with mode markers along them) and hit-testing them.
import { drawTradeMarker } from "./marker.js";
import { clamp } from "./roads.js";
import { MARKER_EVERY_PX, along, routeWidth } from "./routes.js";

/**
 * Draw the routes (world transform). Smallest first so the biggest flows sit on top. Each is a
 * parchment halo (with a faint dark edge) under dashes in the mode colour; the top routes are wider
 * and opaque, the rest thinner and lighter. Marker medallions every ~240 css px along a route (the
 * top routes at any zoom, the rest from the region view in). opts.highlight: a route object to
 * emphasise (others fade).
 */
export function drawTradeRoutes(ctx, routes, vp, o, opts = {}) {
  if (!routes?.length) {
    return;
  }
  const s = vp.s, Rpx = o.Rpx;
  const shown = routesInView(routes, vp);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const hl = opts.highlight;
  const alphaOf = (rt) => {
    if (hl && hl !== rt) {
      return 0.3;
    }
    return rt.top || hl === rt ? 1 : 0.72;
  };
  for (const rt of shown) {
    ctx.globalAlpha = alphaOf(rt);
    strokeRoute(ctx, rt, routeWidth(rt, Rpx), s);
  }
  ctx.globalAlpha = 1;
  routeStuds(ctx, shown, s, Rpx);
  // markers in screen space, spaced along each route
  o.screen();
  for (const rt of shown) {
    rt._markers = [];
    if (Rpx < 8 && !rt.top) {
      continue;
    }
    const n = clamp(Math.round((rt.len * s) / MARKER_EVERY_PX), 1, 4);
    const size = clamp(10 + Rpx * 0.22, 11, 19) * (rt.top ? 0.95 + 0.25 * rt.weight : 0.78);
    ctx.globalAlpha = alphaOf(rt);
    for (let i = 0; i < n; i++) {
      const [mx, my] = along(rt.pts, rt.len, (i + 0.5) / n);
      const [sx, sy] = o.toScreen(mx, my);
      drawTradeMarker(ctx, rt.style.marker, sx, sy, size, rt.style.color);
      rt._markers.push([mx, my, size / 2]);
    }
  }
  ctx.globalAlpha = 1;
  o.world();
}

/** The routes whose box meets the view (with a 40 css px margin), smallest first. */
function routesInView(routes, vp) {
  const pad = 40 / vp.s;
  const shown = [];
  for (let k = routes.length - 1; k >= 0; k--) {
    const rt = routes[k];
    const [x0, y0, x1, y1] = rt.bbox;
    if (x1 < vp.x0 - pad || x0 > vp.x1 + pad || y1 < vp.y0 - pad || y0 > vp.y1 + pad) {
      continue;
    }
    shown.push(rt);
  }
  return shown;
}

/** One route: a parchment halo with a faint dark edge, then dashes or beads in its mode colour. */
export function strokeRoute(ctx, rt, wpx, s) {
  const path = rt.path;
  const halo = wpx * 1.5 + 2;
  ctx.strokeStyle = "rgba(30,20,8,.35)";
  ctx.lineWidth = (halo + 1.4) / s;
  ctx.stroke(path);
  ctx.strokeStyle = "rgba(250,241,214,.9)";
  ctx.lineWidth = halo / s;
  ctx.stroke(path);
  const st = rt.style;
  ctx.strokeStyle = st.color;
  ctx.lineWidth = wpx / s;
  if (st.dash) {
    ctx.lineCap = "butt";
    ctx.setLineDash(st.dash.map((d) => (d * wpx) / s));
  }
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  if (st.dots) {
    // pipeline: amber beads along a dark pipe
    ctx.strokeStyle = st.dots;
    ctx.lineWidth = (wpx * 0.55) / s;
    ctx.setLineDash([0.01 / s, (wpx * 2.4) / s]);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }
}

/** Anchor studs where routes start and end (one per place). */
function routeStuds(ctx, shown, s, Rpx) {
  ctx.fillStyle = "#f3e6c4";
  ctx.strokeStyle = "rgba(18,12,6,.8)";
  ctx.lineWidth = 1 / s;
  const studs = new Set();
  const r = clamp(2 + Rpx * 0.06, 2.4, 4.5) / s;
  for (const rt of shown) {
    for (const k of [0, 2]) {
      const key = `${rt.ends[k]},${rt.ends[k + 1]}`;
      if (studs.has(key)) {
        continue;
      }
      studs.add(key);
      ctx.beginPath();
      ctx.arc(rt.ends[k], rt.ends[k + 1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/**
 * The route nearest to (x, y) km within a few css px of its line or one of its markers, or null.
 */
export function hitRoute(routes, x, y, Rpx, s) {
  let best = null, bestD = Infinity;
  for (const rt of routes || []) {
    const tol = (routeWidth(rt, Rpx) * 0.75 + 4) / s;
    const [x0, y0, x1, y1] = rt.bbox;
    if (x < x0 - tol - 30 / s || x > x1 + tol + 30 / s || y < y0 - tol - 30 / s || y > y1 + tol
        + 30 / s) {
      continue;
    }
    for (const [mx, my, r] of rt._markers || []) {
      if (Math.hypot(x - mx, y - my) <= (r + 2) / s) {
        return rt;
      }
    }
    const p = rt.pts;
    for (let k = 2; k < p.length; k += 2) {
      const d = segDist(x, y, p[k - 2], p[k - 1], p[k], p[k + 1]);
      if (d < tol && d < bestD) {
        bestD = d;
        best = rt;
      }
    }
  }
  return best;
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

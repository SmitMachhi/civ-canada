// Commerce on the map: the trade layer is cached and dims under a highlight, so this overlay
// redraws on top the routes the view is about (the filtered ones, a hovered mode's) and the
// hovered or selected route in gold. Arcs come from the same prepareRoutes() as the layer.
import { prepareRoutes, routeWidth } from "../../../render/art/improvements/routes.js";
import { strokeRoute } from "../../../render/art/improvements/routeDraw.js";
import { routeKey } from "./commerceFmt.js";
import { visibleRoutes } from "./commerceState.js";

function gold(ctx, rt, Rpx, s) {
  const w = routeWidth(rt, Rpx) + 2;
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(10,8,4,.9)";
  ctx.lineWidth = (w + 4) / s;
  ctx.stroke(rt.path);
  ctx.strokeStyle = "#ffd36a";
  ctx.lineWidth = w / s;
  ctx.stroke(rt.path);
  for (const k of [0, 2]) {
    ctx.beginPath();
    ctx.arc(rt.ends[k], rt.ends[k + 1], 5 / s, 0, Math.PI * 2);
    ctx.fillStyle = "#fff3c4";
    ctx.fill();
    ctx.strokeStyle = "rgba(10,8,4,.9)";
    ctx.lineWidth = 1.5 / s;
    ctx.stroke();
  }
}

/** The routes to redraw in their own style: the filtered set, or a hovered mode's. */
function emphasised(T) {
  if (T.modeHot) {
    return (T.trade.routes || []).filter((r) => r.top_mode === T.modeHot);
  }
  return T.st.mode || T.st.zone ? visibleRoutes(T) : [];
}

function draw(T, arcs, ctx, cam) {
  const s = cam.scale, Rpx = T.app.w.grid.R * s;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const r of emphasised(T)) {
    const rt = arcs.get(routeKey(r));
    if (rt) {
      strokeRoute(ctx, rt, routeWidth(rt, Rpx), s);
    }
  }
  const hot = arcs.get(T.hotRoute || T.st.route);
  if (hot) {
    gold(ctx, hot, Rpx, s);
  }
  ctx.restore();
}

/** Register the overlay; T.setHotRoute(key) and T.setModeHot(id) redraw it. */
export function routeOverlay(T) {
  const arcs = new Map(prepareRoutes(T.app.w, T.trade).map((rt) => [routeKey(rt.route), rt]));
  T.cleanup(T.app.registerOverlay({ id: "csl-commerce-routes", z: 90, space: "world",
    draw: (ctx, cam) => draw(T, arcs, ctx, cam) }));
  T.setHotRoute = (key) => {
    if ((key || null) === (T.hotRoute || null)) {
      return;
    }
    T.hotRoute = key || null;
    T.app.requestDraw();
  };
  T.setModeHot = (id) => {
    T.modeHot = id || null;
    T.app.requestDraw();
  };
}

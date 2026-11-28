// The trailer's closing shots: the largest freight flow (trade.json rank 1), pulling out to all the
// trade routes, and the end card over the whole map.
import { caption, caravans, routeGlow, endCard, vignette, darken, win, smooth,
    clamp01 } from "./overlays.js";
import { camAt, camZoom, easeOutQ } from "./moves.js";
import { int, money } from "./facts.js";

// The routes run along the south of the land, so the camera looks a little south and west of them:
// the arcs ride high and right in the frame, clear of the caption block, and the offset (screen px)
// settles to nothing by the end card, where the whole-map framing is the same as ever.
const LIFT = 280, SHIFT = 200, LIFT_AT = 2.3, LIFT_T = 0.5;

function tradeCamera(B, topRt) {
  const { F, T, stage } = B;
  const { land, homeRpx } = F;
  const mid = { x: (topRt.pts[0] + topRt.pts[topRt.pts.length - 2]) / 2,
    y: (topRt.pts[1] + topRt.pts[topRt.pts.length - 1]) / 2 };
  const a = { x: mid.x - 40, y: mid.y + 25, rpx: 30 };
  const b = { x: land.cx + 10, y: land.cy + 5, rpx: homeRpx * 0.98 };
  // one pull-out from the #1 route to the whole map, decelerating all the way through the end card
  // (no stop at the cut): half anchored on the route, half straight to the centre
  return (t) => {
    const k = easeOutQ(t / (T.OUT - T.TRADE)), z = camZoom(a, b, k), l = camAt(a, b, k);
    const u = 1 - smooth((t - LIFT_AT) / LIFT_T), kmPx = 1 / (z.rpx / stage.R * stage.dpr);
    return { x: (z.x + l.x) / 2 - SHIFT * u * kmPx, y: (z.y + l.y) / 2 + LIFT * u * kmPx,
      rpx: z.rpx };
  };
}

function tradeShot(B) {
  const { T, W, H, data, stage, WIDE } = B;
  const trade = data.trade;
  const zone = new Map(trade.zones.map((z) => [z.id, z]));
  const top = trade.routes[0];
  const topRt = stage.model.routes.find((r) => r.route === top);
  const minKm = /at least (\d+)\s*km/.exec(trade.rule)?.[1];
  const TRADE_T = T.END - T.TRADE;
  const za = zone.get(top.a), zb = zone.get(top.b);
  const cam = tradeCamera(B, topRt);
  B.shot({
    id: "trade", t0: T.TRADE, trans: "punch", t1: T.END,
    render(t) {
      const c = cam(t);
      return [
        { view: { ...c, resources: false } },
        { view: { ...c, resources: false, layers: { trade: true } },
            alpha: smooth((t - 0.1) / 0.4) },
        { view: { ...c, ...WIDE, layers: { trade: true } }, alpha: smooth((t - 0.6) / 0.45) },
      ];
    },
    overlay(ctx, t, frame) {
      caravans(ctx, stage.model.routes, frame.toScreen, t, smooth((t - 0.4) / 0.5), 1.3);
      routeGlow(ctx, topRt, frame.toScreen, t, win(t, 0.25, TRADE_T, 0.4, 0.4), 7);
      caption(ctx, W, H, {
        kicker: "Trade routes",
        title: `${trade.routes.length} largest freight flows`,
        sub: `#1: ${za.short} – ${zb.short} (${int(top.dist_km)} km), `
          + `${top.value_mcad == null ? "at least " : ""}`
          + `${money((top.value_mcad ?? top.published_mcad) * 1e6)} in ${trade.year}`,
        source: `Metro and province zones${minKm ? ` ${minKm} km+ apart` : ""} · Canadian Freight `
          + "Analysis Framework",
      }, win(t, 0.45, TRADE_T - 0.05, 0.45, 0.3), clamp01((t - 0.45) / 0.6));
    },
  });
  return { cam, TRADE_T };
}

// The end card: the camera keeps settling on the whole map as the trade arcs fade and the card
// comes up.
function endShot(B, tr) {
  const { T, W, H, data, stage, cfg, WIDE } = B;
  B.shot({
    id: "end", t0: T.END, trans: "cut", t1: T.OUT,
    render(t) {
      const c = tr.cam(tr.TRADE_T + t);
      return [
        { view: { ...c, ...WIDE } },
        // the routes stay faintly lit under the card
        { view: { ...c, ...WIDE, layers: { trade: true } }, alpha: 1 - 0.6 * smooth(t / 0.9) },
      ];
    },
    overlay(ctx, t, frame) {
      caravans(ctx, stage.model.routes, frame.toScreen, t + tr.TRADE_T, 1 - 0.7 * smooth(t / 0.7),
          1.3);
      darken(ctx, W, H, 0.55 * smooth(t / 0.5));
      vignette(ctx, W, H, 0.9 * smooth(t / 0.5));
      const facts = `${data.sources.length} public data sources · every number traceable`;
      endCard(ctx, W, H, cfg, { facts, fallback: cfg.cta }, smooth((t - 0.1) / 0.5),
        clamp01((t - 0.15) / 0.6));
    },
  });
}

export function closingShots(B) {
  endShot(B, tradeShot(B));
}

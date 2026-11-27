// Tile improvements: roads, railroads, ports, airports and freight "trade routes", drawn in code
// as strategy-map art.
//
// Everything here is drawn into the CACHED static map (see ext/layers/, which registers the
// layers), never per frame:
//   * Roads and rail come from infrastructure.json as links between neighbouring hex centres.
//     prepareNetwork() turns them into Path2D pieces once (bucketed into ~300 km tiles so a draw
//     only strokes what is on screen). Inside a hex the links of a class pair off, most opposite
//     first, and each pair is a smooth quadratic curve through the centre, so a route reads as
//     one winding road through junctions; a link left over is a straight spoke. Class 1 (other
//     highways, other rail) is drawn only when zoomed in. Rail sharing a link with a road is
//     shifted to one side so the two read as parallel lines.
//   * Ports and airports are small painted glyphs (sprites, sized in css px by zoom and by rank /
//     hub class).
//   * Trade routes are dashed caravan arcs between the two anchor cities (the ends of trade.json
//     `path`), weighted by value and coloured by the dominant mode, with a cart / boat / barrel
//     marker at the middle. Static: no animation.
//
// Exports
//   prepareNetwork(w, infra) → net        once per data load
//   drawRoads(ctx, net, vp, o) / drawRail(ctx, net, vp, o)
//                                         world transform (km), o = the static-layer options
//   ROAD_MIN_RPX, MAJOR_MIN_RPX, RAIL2_MIN_RPX
//                                         zoom thresholds (hex radius in css px)
//   portTier(port), drawPort(ctx, x, y, sizeKm, opts), drawAirport(ctx, x, y, sizeKm, opts)
//                                         (any transform)
//   prepareRoutes(w, trade) → routes; drawTradeRoutes(ctx, routes, vp, o);
//   hitRoute(routes, x, y, Rpx, s)
//   MODE_STYLE                            per freight mode: colour, dash, marker kind, label
//   routeArc(grid, cellA, cellB, bow) → arc
//                                         the trade-route arc geometry (for advisors drawing the
//                                         same)
//   drawTradeMarker(ctx, kind, x, y, sizePx)
//                                         the medallion marker (screen units)
export { drawTradeMarker } from "./improvements/marker.js";
export {
  MAJOR_MIN_RPX, RAIL2_MIN_RPX, ROAD_MIN_RPX, prepareNetwork,
} from "./improvements/network.js";
export { airportTier, drawAirport } from "./improvements/airports.js";
export { drawPort, portTier } from "./improvements/ports.js";
export { drawRail, drawRoads, roadWidths } from "./improvements/roads.js";
export { drawTradeRoutes, hitRoute } from "./improvements/routeDraw.js";
export {
  MODE_STYLE, TOP_ROUTES, prepareRoutes, routeArc, routeWidth,
} from "./improvements/routes.js";

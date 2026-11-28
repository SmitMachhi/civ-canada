// Commerce: the one selection state T.st = {mode, zone, route} and apply(), which derives every
// visible thing from it (route rows and chips, details, table marks, map highlight, overlay).
// Click handlers only change T.st through the setters below.
import { routeKey } from "./commerceFmt.js";
import { drawZone, zoneHighlight } from "./commerceZones.js";

export function createState(T) {
  T.st = { mode: null, zone: null, route: null };
  T.routeByKey = new Map((T.trade.routes || []).map((r) => [routeKey(r), r]));
}

/** The drawn routes passing the filters (st, or the filters given). */
export function visibleRoutes(T, f = T.st) {
  return (T.trade.routes || []).filter((r) => (!f.mode || r.top_mode === f.mode)
    && (!f.zone || r.a === f.zone || r.b === f.zone));
}

export const routeLabel = (T, r) => `${T.zone(r.a)?.short} – ${T.zone(r.b)?.short}`;

/** The cities at either end of some routes, as a dimming highlight. */
export function routesHighlight(T, list, label) {
  const cities = new Set(list.flatMap((r) => [T.zone(r.a)?.city, T.zone(r.b)?.city]));
  return { cities, dimOthers: true, label };
}

function base(T, vis) {
  const { st } = T;
  const r = st.route && T.routeByKey.get(st.route);
  if (r) {
    return zoneHighlight(T, [T.zone(r.a), T.zone(r.b)], routeLabel(T, r));
  }
  if (st.zone) {
    return zoneHighlight(T, [T.zone(st.zone)], T.zone(st.zone)?.name);
  }
  const mode = (T.trade.modes || []).find((m) => m.id === st.mode);
  return mode ? routesHighlight(T, vis, mode.name) : null;
}

export function apply(T, { frame = false } = {}) {
  const vis = visibleRoutes(T);
  if (T.st.route && !vis.some((r) => routeKey(r) === T.st.route)) {
    T.st.route = null;
  }
  T.drawRoutes(vis);
  drawZone(T);
  T.modeBars?.setSelected(T.st.mode);
  T.link.base(base(T, vis), { frame });
  T.app.requestDraw();
}

/** Each setter toggles: choosing the current one again clears it. */
export function selectRoute(T, key) {
  T.st.route = T.st.route === key ? null : key;
  // a route the filters hide (clicked on the map) clears them rather than being dropped
  if (T.st.route && !visibleRoutes(T).some((r) => routeKey(r) === key)) {
    Object.assign(T.st, { mode: null, zone: null });
  }
  apply(T, { frame: !!T.st.route });
}

export function setZone(T, id) {
  T.st.zone = T.st.zone === id ? null : id;
  apply(T, { frame: !!T.st.zone });
}

export function setMode(T, id) {
  T.st.mode = T.st.mode === id ? null : id;
  apply(T);
}

/** Escape: the route first, then the zone and mode filters; true if anything was cleared. */
export function clearOne(T) {
  if (T.st.route) {
    T.st.route = null;
  } else if (T.st.zone || T.st.mode) {
    Object.assign(T.st, { zone: null, mode: null });
  } else {
    return false;
  }
  apply(T);
  return true;
}

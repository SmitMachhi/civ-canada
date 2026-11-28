// Static map layers for the map art, as factories over a model (model.js) and a switch state, so
// the app (index.js) and the art gallery (web/dev/gallery.js) draw exactly the same thing.
//
//   makeLayers(model, on, {tips}) → [layer, …]
//     on = {roads, rail, hubs, military, wonders, trade} (booleans, read live)
//
// z slots (render/map.js Z): roads 55 and rail 56 (above rivers and borders, under city tiles),
// protected land 57 and restricted ground 58 (hatching on hexes), ports & airports 65, forts 66,
// wonders 67 (above city tiles, under the fog), name plates 82 (above resource pins; forts and
// wonders laid out together, clear of city banners and City View district plaques: plates.js),
// trade routes 85 (above resources, under province names). Everything is drawn into the cached
// static map; nothing animates. Each layer names its data file in `data`: the share image credits
// its sources.
import {
  drawRoads, drawRail, drawPort, drawAirport, drawTradeRoutes, hitRoute, ROAD_MIN_RPX,
} from "../../render/art/improvements.js";
import { drawFort, drawRestricted, drawProtected, drawWonder } from "../../render/art/sites.js";
import { visibleSites, siteSize, hitSites } from "./model.js";
import { inVp, platesLayer } from "./plates.js";
import { esc } from "../../format.js";

/** Draw a list of sites with their painter (world transform, sizes from css px). */
function drawSites(ctx, vp, o, list, paint) {
  const s = vp.s;
  const pad = 90 / s;
  for (const it of list) {
    if (!inVp(it, vp, pad)) {
      continue;
    }
    const size = siteSize(it, o.Rpx) / s;
    if (it.dim) {
      ctx.globalAlpha = 0.5;
    }
    paint(it, size);
    ctx.globalAlpha = 1;
  }
}

// Roads and rail. While a lens colours the map, they fade so the data stays readable.
function lineLayers({ m, on, ver }) {
  const lensAlpha = (o) => (o.lens ? 0.55 : 1);
  return [{
    id: "roads", z: 55, minRpx: ROAD_MIN_RPX, data: "infrastructure",
    visible: () => !!on.roads && !!m.net,
    sig: ver,
    draw(ctx, vp, w, o) {
      ctx.globalAlpha = lensAlpha(o);
      drawRoads(ctx, m.net, vp, o);
    },
  }, {
    id: "rail", z: 56, minRpx: ROAD_MIN_RPX, data: "infrastructure",
    visible: () => !!on.rail && !!m.net,
    sig: ver,
    draw(ctx, vp, w, o) {
      ctx.globalAlpha = lensAlpha(o);
      drawRail(ctx, m.net, vp, o);
    },
  }];
}

// Protected land (national parks) and restricted ground (large Defence properties) as hatching.
function groundLayers({ m, on, ver, tips, grid }) {
  return [{
    id: "protected", z: 57, minRpx: 3, data: "wonders",
    visible: () => !!on.wonders && m.parks.length > 0,
    sig: ver,
    draw(ctx, vp, w, o) {
      if (o.lens) {
        return; // a lens owns the hex colours
      }
      drawProtected(ctx, m.parks, vp, o);
    },
  }, {
    id: "restricted", z: 58, minRpx: 3, data: "military",
    visible: () => !!on.military && m.ranges.length > 0,
    sig: ver,
    draw(ctx, vp, w, o) {
      drawRestricted(ctx, m.ranges, vp, o);
    },
    hit(x, y, Rpx) {
      const cell = grid().cellAt(x, y);
      if (cell < 0) {
        return null;
      }
      // forts on top get their own hit first (higher z); here, the range whose hexes hold the
      // pointer
      for (const r of m.ranges) {
        if (r.cells.has(cell)) {
          return { kind: "range", data: r.range };
        }
      }
      return null;
    },
    tooltip: (it) => tips.range?.(it.data, m) ?? null,
  }];
}

// A layer of sites drawn with `paint`, picked per zoom by visibleSites.
function siteLayer(H, def, items, paint, tooltip) {
  const { m, ver, grid } = H;
  const layer = {
    ...def, sig: ver,
    list: (Rpx) => visibleSites(m, def.id, items(), Rpx),
    draw(ctx, vp, w, o) {
      drawSites(ctx, vp, o, layer.list(o.Rpx), (it, size) => paint(ctx, it, size));
    },
    warm(ctx, vp, w, o) { layer.draw(ctx, vp, w, o); },
    hit: (x, y, Rpx) => hitSites(layer.list(Rpx), x, y, Rpx, grid()),
    tooltip,
  };
  return layer;
}

function hubsLayer(H) {
  const { m, on, tips, moved } = H;
  return siteLayer(H, {
    id: "hubs", z: 65, minRpx: 10, data: "infrastructure",
    visible: () => !!on.hubs && (m.ports.length > 0 || m.airports.length > 0),
  }, () => [...m.ports, ...m.airports], (ctx, it, size) => {
    if (it.kind === "port") {
      drawPort(ctx, it.x, it.y, size);
    } else {
      drawAirport(ctx, it.x, it.y, size, { tier: it.tier });
    }
  }, (it) => moved(it, (it.kind === "port" ? tips.port?.(it.data, m)
    : tips.airport?.(it.data, m)) ?? null));
}

function fortsLayer(H) {
  const { m, on, tips, moved } = H;
  return siteLayer(H, {
    id: "forts", z: 66, minRpx: 8, data: "military",
    visible: () => !!on.military && m.installations.length > 0,
  }, () => m.installations, (ctx, it, size) => {
    drawFort(ctx, it.x, it.y, size, { tier: it.tier });
  }, (it) => moved(it, tips.fort?.(it.data, m) ?? null));
}

function wondersLayer(H) {
  const { m, on, tips, moved } = H;
  return siteLayer(H, {
    id: "wonders", z: 67, minRpx: 2.4, data: "wonders",
    visible: () => !!on.wonders && (m.wonders.length > 0 || m.landmarks.length > 0),
  }, () => [...m.wonders, ...m.landmarks], (ctx, it, size) => {
    drawWonder(ctx, it.wkind, it.x, it.y, size, { motif: it.motif, rank: it.data.rank });
  }, (it) => moved(it, it.kind === "landmark"
    ? tips.landmark?.(it.data, m) ?? null
    : tips.wonder?.(it.data, m) ?? null));
}

function tradeLayer({ m, on, ver, tips, grid }) {
  return {
    id: "trade", z: 85, minRpx: 2, data: "trade",
    visible: () => !!on.trade && m.routes.length > 0,
    sig: ver,
    draw(ctx, vp, w, o) {
      drawTradeRoutes(ctx, m.routes, vp, o);
    },
    hit: (x, y, Rpx) => {
      const rt = hitRoute(m.routes, x, y, Rpx, Rpx / grid().R);
      return rt ? { kind: "route", data: rt } : null;
    },
    tooltip: (it) => tips.route?.(it.data, m) ?? null,
  };
}

export function makeLayers(model, on, { tips = {}, app = null } = {}) {
  const m = model;
  // A site moved off its city tile says so under its tooltip (the numbers are always the true
  // site's).
  // A hex can lie in one city's area (its footprint) and hold another city's banner (London's
  // area, Ingersoll's banner): a site of that area's city names its own city first.
  const moved = (it, html) => {
    if (!html || !it.nudged || typeof html !== "string") {
      return html;
    }
    const city = m.w.cityByCell.get(it.cell);
    const own = app?.cityById?.get(it.data?.cma);
    const inOwn = own && own !== city && own.footprint?.includes(it.cell);
    let where = "a city hex";
    if (inOwn) {
      where = `${esc(own.name)}'s city area, on the hex of `
        + `${esc(city?.name || "another city")}'s banner`;
    } else if (city) {
      where = `${esc(city.name)}'s city hex`;
    }
    return `${html}<br><span class="muted">Drawn on the next hex so it stays visible; its true `
      + `location falls in ${where}.</span>`;
  };
  const H = { m, on, tips, moved, ver: () => `v${m.version}`, grid: () => m.w.grid };
  const hubs = hubsLayer(H), forts = fortsLayer(H), wonders = wondersLayer(H);
  return [...lineLayers(H), ...groundLayers(H), hubs, forts, wonders,
    platesLayer(m, on, app, wonders, forts), tradeLayer(H)];
}

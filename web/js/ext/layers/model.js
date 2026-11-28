// The map-art model: turns the optional map-layer files (infrastructure, military, wonders, trade)
// into what the layers draw, once per data arrival, and decides where each site stands inside its
// hex so sites never sit on a city tile or on each other.
//
//   createModel(w) → model; model.setData(name, data) (re-runs the placement); model.version (bumps
//   on change) model fields: net, ports, airports, installations, ranges (cell sets), parks (cell
//   sets), wonders, routes, data each site item: {kind, data, cell, x, y (km, where it is drawn),
//   size(Rpx) → css px, minRpx, prio} visibleSites(model, layerId, Rpx) → items drawn at this zoom
//   (decluttered, cached per zoom bucket) wonderMotif(w, wonder) → the sprite motif for a
//   wonders.json row, from its kind and hex
//
// Sites whose true hex is a city tile (or a big metro's spill tile, or the hexes its banner covers)
// are drawn on the nearest free hex one ring out, leaning toward their true point (placement.js);
// item.cell stays the true hex and item.drawCell is where the glyph stands (item.nudged = true).
// Tooltips always describe the true site.
import {
  prepareNetwork, prepareRoutes, airportTier,
} from "../../render/art/improvements.js";
import { prepareCellSet } from "../../render/art/sites.js";
import { hashStr, nearWater, place, towards, waterAngle } from "./placement.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const UNI_MOTIFS = ["hall", "redhall", "spire"];
const FORT_MIN_RPX = new Map([["major", 8], ["base", 22]]); // any other tier: 40
const FORT_SCALE = new Map([["major", 1.0], ["base", 0.8]]); // any other tier: 0.62

// The motif from what the data says the site is: its kind (wonders.json: natural, coastal,
// monument = a national historic site, university) and, for a park, its hex's relief and water.
// No hand-kept table of names.
export function wonderMotif(w, x) {
  if (x.kind === "university") {
    return UNI_MOTIFS[hashStr(x.id) % 3];
  }
  if (x.kind === "coastal") {
    return "coast";
  }
  if (x.kind !== "natural") {
    return "historic";
  }
  if (w.raw.relief?.[x.cell] >= 2) {
    return "peak";
  }
  return nearWater(w, x.cell) ? "coast" : "forest";
}

// Zoom rules (hex radius in css px) and sizes (css px), per site kind. Exported for the gallery and
// the docs. Airports are drawn from the hex radius infrastructure.json `zoom` gives their class.
export const SITE_RULES = {
  port: {
    // one size and one zoom for every port (infrastructure.json `port_zoom`): no source ranks them
    size: (Rpx) => clamp(Rpx * 0.86, 13, 58),
  },
  airport: {
    size: (tier, Rpx) => clamp(Rpx * [1.0, 0.86, 0.72, 0.62, 0.62][tier], 12,
      [62, 54, 46, 40, 40][tier]),
  },
  fort: {
    minRpx: (f) => FORT_MIN_RPX.get(f.tier) ?? 40,
    size: (tier, Rpx) => clamp(Rpx * (FORT_SCALE.get(tier) ?? 0.62), 12,
      tier === "major" ? 66 : 52),
  },
  wonder: {
    minRpx: () => 2.4,
    size: (rank, Rpx) => clamp(Rpx * 1.3, rank <= 5 ? 15 : 13, 88),
  },
};

function setInfrastructure(m, w, data) {
  m.net = data ? prepareNetwork(w, data) : null;
  m.ports = (data?.ports || []).filter(okCell(w)).map((p) => ({
    kind: "port", data: p, cell: p.cell, prio: 300, minRpx: data.port_zoom,
    pref: waterAngle(w, p),
  }));
  m.airports = (data?.airports || []).filter(okCell(w)).map((a, k) => {
    const tier = airportTier(a);
    return {
      kind: "airport", data: a, cell: a.cell, tier, prio: 400 + tier * 1000 + k,
      minRpx: data.zoom?.[a.class], pref: towards(w, a, 30),
    };
  });
}

function setMilitary(m, w, data) {
  m.installations = (data?.installations || []).filter(okCell(w)).map((f, k) => ({
    kind: "fort", data: f, cell: f.cell, tier: f.tier, prio: 200 + k,
    minRpx: data.zoom?.[f.tier] ?? SITE_RULES.fort.minRpx(f), pref: 150,
  }));
  m.ranges = m.installations.filter((f) => f.data.large)
    .map((f) => ({ range: f.data, ...prepareCellSet(w, [f.cell]) }));
  m.rangeById = new Map(m.ranges.map((r) => [r.range.id, r]));
}

function setWonders(m, w, data) {
  m.wonders = (data?.wonders || []).filter(okCell(w)).map((x, k) => ({
    kind: "wonder", data: x, cell: x.cell, wkind: ART_KIND[x.kind] || "landmark",
    prio: (x.rank || 99) * 4 + k * 0.01, minRpx: SITE_RULES.wonder.minRpx(),
    pref: 90, motif: wonderMotif(w, x),
  }));
  m.parks = (data?.wonders || []).filter((x) => x.rule === "national_park" && x.cells?.length > 1)
    .map((x) => ({ wonder: x, ...prepareCellSet(w, x.cells) }));
}

export function createModel(w) {
  const m = {
    w, version: 0, data: {},
    net: null, ports: [], airports: [], installations: [], ranges: [], parks: [], wonders: [],
    routes: [],
    rangeById: new Map(),
    _vis: new Map(),
  };
  m.setData = (name, data) => {
    m.data[name] = data || null;
    if (name === "infrastructure") {
      setInfrastructure(m, w, data);
    } else if (name === "military") {
      setMilitary(m, w, data);
    } else if (name === "wonders") {
      setWonders(m, w, data);
    } else if (name === "trade") {
      m.routes = data ? prepareRoutes(w, data) : [];
    }
    place(m);
    m._vis.clear();
    m.version++;
  };
  return m;
}

const ART_KIND = { natural: "natural", university: "university" }; // the rest draw as landmarks
const okCell = (w) => (x) => x && Number.isInteger(x.cell) && x.cell >= 0
  && x.cell < w.grid.size;

/** Glyph size (css px) of a site at a zoom. */
export function siteSize(it, Rpx) {
  const k = Rpx >= 16 ? it.k ?? 1 : 1; // zoomed out only one site per hex shows anyway
  if (it.kind === "port") {
    return k * SITE_RULES.port.size(Rpx);
  }
  if (it.kind === "airport") {
    return k * SITE_RULES.airport.size(it.tier, Rpx);
  }
  if (it.kind === "fort") {
    return k * SITE_RULES.fort.size(it.tier, Rpx);
  }
  return k * SITE_RULES.wonder.size(it.data.rank || 99, Rpx);
}

/**
 * The items of a layer drawn at this zoom: passing their zoom rule, then decluttered greedily by
 * priority (a site is skipped when it would cover more than ~40% of one already kept). Depends only
 * on the zoom (not the viewport), so hit tests agree with what was drawn; cached per 0.25 px
 * bucket.
 */
export function visibleSites(m, layerId, items, Rpx) {
  const b = Math.round(Rpx * 4) / 4;
  const key = `${layerId}|${b}`;
  let out = m._vis.get(key);
  if (out) {
    return out;
  }
  const s = b / m.w.grid.R; // css px per km
  const cand = items.filter((it) => b >= it.minRpx).sort((p, q) => p.prio - q.prio);
  out = [];
  const kept = [];
  for (const it of cand) {
    const r = siteSize(it, b) / 2;
    const x = it.x * s, y = it.y * s;
    let ok = true;
    for (const [kx, ky, kr] of kept) {
      if ((kx - x) ** 2 + (ky - y) ** 2 < ((kr + r) * 0.62) ** 2) {
        ok = false;
        break;
      }
    }
    if (!ok) {
      continue;
    }
    kept.push([x, y, r]);
    out.push(it);
  }
  if (m._vis.size > 400) {
    m._vis.clear();
  }
  m._vis.set(key, out);
  return out;
}

/** The topmost item of `list` under (x, y) km at this zoom, or null. */
export function hitSites(list, x, y, Rpx, grid) {
  const s = Rpx / grid.R;
  for (let k = list.length - 1; k >= 0; k--) {
    const it = list[k];
    const r = (siteSize(it, Rpx) / 2) * 0.85 / s;
    if ((it.x - x) ** 2 + (it.y - y) ** 2 <= r * r) {
      return it;
    }
  }
  return null;
}

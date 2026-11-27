// Made-up map-layer data on the landscape scene: roads, rail, ports, airports, forts, a range, a
// park, wonders and trade routes, in the shapes ext/layers/model.js reads.

/** Cell helpers for the scene grid: at(r, c), walk(start, dirs), links(cells, cls, name), site. */
function helpers(grid) {
  const at = (r, c) => r * grid.cols + c;
  const walk = (start, dirs) => {
    const cells = [start];
    for (const d of dirs) cells.push(grid.neighbour(cells[cells.length - 1], d));
    return cells.filter((c) => c >= 0);
  };
  const links = (cells, cls, name) => cells.slice(1).map((b, k) => {
    const a = cells[k];
    return a < b ? [a, b, cls, name] : [b, a, cls, name];
  });
  const site = (cell, o) => ({
    cell, x: grid.cx(cell), y: grid.cy(cell), province: "90", division: null, cma: null, ...o,
  });
  return { at, walk, links, site };
}

function infrastructure({ at, walk, links, site }) {
  const roads = [
    ...links(walk(at(11, 5), Array(18).fill(0)), 0, "Hwy 1"),
    ...links(walk(at(11, 8), [5, 5, 4, 5, 5, 4, 5]), 0, "Hwy 2"),
    ...links(walk(at(14, 6), [0, 0, 5, 0, 0, 0, 1, 0, 0, 0, 0, 5, 0, 0]), 1, "Hwy 9"),
  ];
  const rail = [
    ...links(walk(at(9, 5), [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 5, 5, 0, 0]), 0),
    ...links(walk(at(11, 12), [0, 0, 0, 0]), 0),
    ...links(walk(at(8, 14), [1, 1, 0, 1, 1]), 1),
  ];
  const port = (cell, id, name, scalerank, tier) =>
    site(cell, { id, name, scalerank, tier, tonnes: null });
  const airport = (cell, id, name, cls, passengers, cargo) =>
    site(cell, { id, name, class: cls, passengers, cargo_t: cargo, year: 2025 });
  return {
    roads, rail,
    // as infrastructure.json: each airport class's zoom (hex radius css px) and name
    zoom: { nas: 10, regional: 15, arctic: 22, other: 36 },
    airport_classes: { nas: "National Airports System", regional: "Regional or local airport",
      arctic: "Arctic airport", other: "Other airport" },
    ports: [
      port(at(11, 5), "p1", "Harbour City Port", 3, 0),
      port(at(8, 10), "p2", "Lake Port", 6, 1),
      port(at(6, 14), "p3", "River Landing", 8, 2),
    ],
    port_tiers: [{ tier: 0, max_scalerank: 4, zoom: 10 }, { tier: 1, max_scalerank: 6, zoom: 22 },
      { tier: 2, max_scalerank: 10, zoom: 40 }],
    airports: [
      airport(at(12, 9), "AAA", "Harbour City International", "nas", 3e7, 4e5),
      airport(at(8, 15), "BBB", "Midtown Regional", "regional", 5e5, 2e3),
      airport(at(4, 10), "CCC", "North Bay Airstrip", "arctic", 4e4, 300),
      airport(at(13, 22), "DDD", "Pinefield Aerodrome", "other", null, null),
    ],
  };
}

// National Defence properties as military.json has them: a tier by land area and `large` for
// 200 km² or more (drawn as restricted ground on its own hex).
function military({ at, site }) {
  const prop = (cell, id, name, tier, area) => site(cell, {
    id, name, tier, area_km2: area, large: area >= 200, parcels: 1, csd: "Scene County",
  });
  return {
    zoom: { major: 8, base: 22, site: 40 },
    installations: [
      prop(at(13, 12), "00001", "CFB Alpha", "major", 420),
      prop(at(10, 5), "00002", "Dockyard", "base", 2.5),
      prop(at(6, 18), "00003", "Wing Beta", "major", 30),
      prop(at(9, 20), "00004", "Armoury", "site", 0.2),
      prop(at(3, 15), "00005", "Training Site", "site", 0.6),
    ],
  };
}

function wonders({ at, site }) {
  const park = [at(2, 23), at(3, 22), at(3, 23), at(4, 23), at(3, 24)];
  return {
    rules: [], wonders: [
      site(at(3, 23), {
        id: "park-X", name: "Snowcap National Park", short: "Snowcap", kind: "natural",
        rule: "national_park", rank: 1, metrics: {}, cells: park,
      }),
      site(at(12, 19), {
        id: "univ-1", name: "Capital University", short: "Capital U.", kind: "university",
        rule: "research_university", rank: 4, metrics: {},
      }),
      site(at(9, 12), {
        id: "nhs-1", name: "Old Tower National Historic Site", short: "Old Tower",
        kind: "monument", rule: "landmark", rank: 2, metrics: { type: null },
      }),
    ],
  };
}

function trade({ at }) {
  // Zones and their anchor cells, then routes between zones (render/art/improvements/routes.js).
  const anchors = { 1: [11, 8], 2: [12, 19], 3: [4, 9], 4: [8, 14], 5: [3, 12], 6: [14, 22] };
  const zones = Object.entries(anchors)
    .map(([id, rc]) => ({ id, name: `Zone ${id}`, anchor: { cell: at(...rc) } }));
  const route = (a, b, rank, value, mode) => ({
    a, b, rank, value_mcad: value, published_mcad: value, top_mode: mode,
  });
  return {
    zones, routes: [
      route("1", "2", 1, 60000, "truck"), route("3", "2", 2, 30000, "pipeline"),
      route("4", "1", 3, 18000, "water"), route("5", "6", 4, 20000, "rail"),
    ],
  };
}

/** Layer data for the scene world w: {infrastructure, military, wonders, trade}. */
export function sceneLayerData(w) {
  const h = helpers(w.grid);
  return {
    infrastructure: infrastructure(h), military: military(h), wonders: wonders(h), trade: trade(h),
  };
}

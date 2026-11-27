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
  const port = (cell, id, name, type, rank, tons) =>
    site(cell, { id, name, type, rank, tons, year: 2023 });
  const airport = (cell, id, name, hub, enplanements, o = {}) =>
    site(cell, { id, name, hub, enplanements, year: 2025, ...o });
  return {
    roads, rail,
    ports: [
      port(at(11, 5), "p1", "Harbour City Port", "coastal", 1, 1.6e8),
      port(at(8, 10), "p2", "Lake Port", "great_lakes", 30, 9e6),
      port(at(6, 14), "p3", "River Landing", "inland", 12, 3e7),
    ],
    airports: [
      airport(at(12, 9), "AAA", "Harbour City International", "L", 3e7),
      airport(at(8, 15), "BBB", "Midtown Regional", "M", 5e6),
      airport(at(4, 10), "CCC", "Pinefield Airfield", "N", 4e4),
      airport(at(13, 22), "DDD", "Cargo Field", null, null, { cargo_lbs: 1e9 }),
    ],
  };
}

function military({ at, site }) {
  const inst = (cell, id, component, tier, o = {}) => site(cell, {
    id, name: id, component, tier, status: "act", joint: false, area_km2: 100, cells: null, ...o,
  });
  return {
    components: [],
    installations: [
      inst(at(13, 12), "Fort Alpha", "army", "major"),
      inst(at(10, 5), "Naval Base Bay", "navy", "major", { joint: true }),
      inst(at(6, 18), "Beta Air Base", "air_force", "major"),
      inst(at(14, 9), "Camp Gamma", "marines", "base"),
      inst(at(9, 20), "Militia Armoury", "army_guard", "site"),
      inst(at(13, 16), "Air Reserve Station", "air_guard", "base"),
      inst(at(3, 15), "Reserve Centre", "army_reserve", "site"),
    ],
    ranges: [{
      id: "r1", name: "Proving Ground", component: "army", area_km2: 4000, province: "91",
      cells: [at(4, 20), at(4, 21), at(5, 20), at(5, 21), at(5, 22), at(6, 21), at(6, 22)],
    }],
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
        id: "nhs-1", name: "Old Memorial", short: "Old Memorial", kind: "landmark",
        rule: "landmark", rank: 2, metrics: {}, curated: true,
      }),
    ],
  };
}

function trade({ at }) {
  // Zones and their anchor cells, then routes between zones (render/art/improvements/routes.js).
  const anchors = { 1: [11, 8], 2: [12, 19], 3: [4, 9], 4: [8, 14], 5: [3, 12], 6: [14, 22] };
  const zones = Object.entries(anchors)
    .map(([id, rc]) => ({ id, name: `Zone ${id}`, anchor: { cell: at(...rc) } }));
  const route = (a, b, rank, value, mode) => ({ a, b, rank, value_mcad: value, top_mode: mode });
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

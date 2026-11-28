// Data loading: the core files main() waits for, and optional files loaded once on request
// (app.loadData), with the small map-layer files fetched right after the first frame.

export async function loadJSON(name, optional = false) {
  try {
    const r = await fetch(`data/${name}.json`);
    if (!r.ok) {
      throw new Error(`data/${name}.json: HTTP ${r.status}`);
    }
    return await r.json();
  } catch (err) {
    if (optional) {
      return null;
    }
    throw err;
  }
}

/** [world, cities, nation, lenses, sources, provinces, resources, estimates, landmarks]; optional
 * ones may be null. Landmarks load here so the first frame knows each city's signature. */
export function loadCoreData() {
  return Promise.all([
    loadJSON("world"), loadJSON("cities"), loadJSON("nation"),
    loadJSON("lenses", true), loadJSON("sources", true), loadJSON("provinces", true),
    loadJSON("resources", true), loadJSON("estimates", true), loadJSON("landmarks", true),
  ]);
}

// Optional data files (docs/DATA_CONTRACTS.md). Small map-layer files are fetched right after the
// first frame; the others only when something asks for them (app.loadData(name)). A missing file
// (404) loads as null.
// The first frame draws no lens: lens values (lenses/<id>) load when a lens or the City View asks.
const EAGER_DATA = ["infrastructure", "military", "wonders", "trade"];
const DATA_NAME = /^(lenses\/)?[a-z0-9_-]+$/; // "lenses/<id>": one lens's values

/** app.loadData(name) → Promise<data | null>: one cached promise per name; emits "data". */
export function createDataLoader(app, events) {
  const dataLoads = new Map(); // name → Promise<data | null>
  return function loadData(name) {
    if (!DATA_NAME.test(String(name))) {
      return Promise.reject(new Error(`loadData: bad name "${name}"`));
    }
    if (!dataLoads.has(name)) {
      dataLoads.set(name, loadJSON(name, true).then((d) => {
        // A lens's values that failed to load are fetched again on the next ask (a retry).
        if (d == null && name.startsWith("lenses/")) {
          dataLoads.delete(name);
        }
        app.data[name] = d ?? null;
        events.emit("data", { name, data: app.data[name] });
        return app.data[name];
      }));
    }
    return dataLoads.get(name);
  };
}

// Small optional map-layer files load once the first frame is on screen (extensions can await
// app.loadData). A timer backs up the frame callback, which never fires in a background tab.
export function kickEagerData(loadData) {
  let eagerKicked = false;
  const kickEager = () => {
    if (!eagerKicked) {
      eagerKicked = true;
      EAGER_DATA.forEach((n) => loadData(n));
    }
  };
  requestAnimationFrame(() => setTimeout(kickEager, 0));
  setTimeout(kickEager, 400);
}

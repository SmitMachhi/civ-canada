// The active lens and its value band: the lens dock, the colours (applyLens) and the minimap.
// A lens's per-cell values live in data/lenses/<id>.json and load the first time it is shown;
// until they arrive the map keeps the lens it has (c.pendingLens names the one on its way).
import { applyLens } from "../world.js";
import { initLensDock } from "../ui/lenses.js";
import { describeCanvas } from "./selection.js";

export function initLens(c) {
  c.dock = initLensDock({
    lenses: c.lensFile, sources: c.sources || [], w: c.w,
    onPick: (lens) => setLens(c, lens),
    onBand: (band) => setBand(c, band),
    onPedia: (at) => c.pedia?.open?.("Lenses", at),
  });
  c.minimapQueued = false;
  // Values loaded by anyone (app.loadData("lenses/<id>"), the eager list) join their lens.
  c.events.on("data", ({ name, data }) => {
    const lens = name.startsWith("lenses/") && c.lensById.get(name.slice(7));
    if (lens && data?.id === lens.id && Array.isArray(data.values)) {
      lens.values = data.values;
      lens.residents = data.residents; // density only: the people of each hex
    }
  });
}

function rebuildMinimap(c) {
  if (c.minimapQueued) {
    return;
  }
  c.minimapQueued = true;
  requestAnimationFrame(() => {
    c.minimapQueued = false;
    c.minimap.rebuild();
  });
}

/** Promise<lens>: the lens with its `values` attached (loaded once, through app.loadData). */
export function ensureLensValues(c, lens) {
  if (lens.values) {
    return Promise.resolve(lens);
  }
  return c.loadData(`lenses/${lens.id}`).then(() => {
    if (!lens.values) {
      throw new Error(`data/lenses/${lens.id}.json: missing or malformed`);
    }
    return lens;
  });
}

/** Says on screen that a lens's values did not load (the toast), and logs why. */
export function lensFailed(c, lens, err) {
  console.error(err);
  c.toast?.(`${lens.name} lens could not load. Try again.`);
}

export function setLens(c, lens) {
  c.pendingLens = lens;
  c.dock.setLoading(lens && !lens.values ? lens : null);
  if (lens && !lens.values) {
    ensureLensValues(c, lens).then(() => {
      if (c.pendingLens === lens) {
        setLens(c, lens);
      }
    }, (err) => {
      if (c.pendingLens !== lens) {
        return;
      }
      c.pendingLens = c.state.lens;
      c.dock.setLoading(null);
      lensFailed(c, lens, err);
    });
    return;
  }
  const { state } = c;
  const changed = lens !== state.lens;
  state.lens = lens;
  state.band = null;
  applyLens(c.w, lens, null);
  c.dock.render(lens, null);
  rebuildMinimap(c);
  describeCanvas(c);
  c.requestDraw();
  c.url.schedule();
  if (changed) {
    c.events.emit("lens", lens);
  }
}

export function setBand(c, band) {
  if (!c.state.lens) {
    return;
  }
  c.state.band = band;
  applyLens(c.w, c.state.lens, band);
  rebuildMinimap(c);
  c.requestDraw(); // the cache key includes the band, so the static layer re-renders
}

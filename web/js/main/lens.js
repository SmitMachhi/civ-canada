// The active lens and its value band: the lens dock, the colours (applyLens) and the minimap.
import { applyLens } from "../world.js";
import { initLensDock } from "../ui/lenses.js";
import { describeCanvas } from "./selection.js";

export function initLens(c) {
  c.dock = initLensDock({
    lenses: c.lensFile, sources: c.sources || [], w: c.w,
    onPick: (lens) => setLens(c, lens),
    onBand: (band) => setBand(c, band),
  });
  c.minimapQueued = false;
}

function rebuildMinimap(c) {
  if (c.minimapQueued) return;
  c.minimapQueued = true;
  requestAnimationFrame(() => {
    c.minimapQueued = false;
    c.minimap.rebuild();
  });
}

export function setLens(c, lens) {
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
  if (changed) c.events.emit("lens", lens);
}

export function setBand(c, band) {
  if (!c.state.lens) return;
  c.state.band = band;
  applyLens(c.w, c.state.lens, band);
  rebuildMinimap(c);
  c.requestDraw(); // the cache key includes the band, so the static layer re-renders
}

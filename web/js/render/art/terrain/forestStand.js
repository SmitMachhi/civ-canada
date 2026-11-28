// A flat forest cell's stand (plan.js planForest): how many clumps, and of which trees.
import { COVER } from "../../../terrain.js";

/** How many tree clumps a forest cell gets: more as the zoom grows and the forest thickens. */
export function clumpCount(lod, d) {
  if (lod === "far") {
    return d >= 0.45 ? 1 : 0;
  }
  if (lod === "mid") {
    return d >= 0.6 ? 3 : 2;
  }
  if (lod === "near") {
    if (d >= 0.6) {
      return 4;
    }
    return d >= 0.4 ? 3 : 2;
  }
  return d >= 0.6 ? 5 : 3;
}

/** Clump kind from the cover; tall evergreen ground carries snow on its conifers. */
export function forestKind(cv, elev) {
  if (cv === COVER.DECIDUOUS) {
    return "decid";
  }
  if (cv === COVER.EVERGREEN) {
    return elev > 2200 ? "conifsnow" : "conif";
  }
  return "mixed";
}

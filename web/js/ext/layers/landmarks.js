// The editorial landmarks of landmarks.json as map sites: the sites whose art is drawn, and the
// wonders that take a landmark's art (the same place: the wonder keeps its figures).
import { hasLandmarkArt } from "../../render/art/sites.js";

const drawn = (row) => row && hasLandmarkArt(row.art);

/** {landmarks: site items, wonderArt: Map wonder id → wonder_art row}, drawn art only. */
export function landmarkItems(data, minRpx) {
  const landmarks = (data?.sites || []).filter(drawn).map((site, k) => ({
    kind: "landmark", data: site, cell: site.cell, wkind: "iconic", motif: site.art,
    prio: k * 0.01, minRpx, pref: 90,
  }));
  const wonderArt = new Map((data?.wonder_art || []).filter(drawn).map((r) => [r.wonder, r]));
  return { landmarks, wonderArt };
}

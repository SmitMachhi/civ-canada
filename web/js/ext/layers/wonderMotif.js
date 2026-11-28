// A wonder's sprite motif (ext/layers/model.js draws wonders with it).
import { hashStr, nearWater } from "./placement.js";

const UNI_MOTIFS = ["hall", "redhall", "spire"];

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

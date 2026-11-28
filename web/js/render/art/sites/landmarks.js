// The landmark sites' art by art id (landmarks.json `art`): each paints in the wonder stamp's
// unit box on the plinth (sites/wonders.js). A landmark whose art is not here yet is not drawn on
// the map; the gallery shows it as a placeholder. docs/LANDMARK_ART.md says how to add one.
import { paintGreatBearLake } from "./greatBearLake.js";
import { paintMoraineLake } from "./moraineLake.js";
import { paintMountLogan } from "./mountLogan.js";

export const LANDMARK_ART = {
  mountLogan: paintMountLogan,
  greatBearLake: paintGreatBearLake,
  moraineLake: paintMoraineLake,
};

export const hasLandmarkArt = (id) => Object.hasOwn(LANDMARK_ART, id);

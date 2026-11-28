// The landmark sites' art by art id (landmarks.json `art`): each paints in the wonder stamp's
// unit box on the plinth (sites/wonders.js). A landmark whose art is not here yet is not drawn on
// the map; the gallery shows it as a placeholder. docs/LANDMARK_ART.md says how to add one.
import { paintLakeLouise } from "./lakeLouise.js";
import { paintNiagaraFalls } from "./niagaraFalls.js";
import { paintPeggysCove } from "./peggysCove.js";

export const LANDMARK_ART = {
  niagaraFalls: paintNiagaraFalls,
  lakeLouise: paintLakeLouise,
  peggysCove: paintPeggysCove,
};

export const hasLandmarkArt = (id) => Object.hasOwn(LANDMARK_ART, id);

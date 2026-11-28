// The landmark sites' art by art id (landmarks.json `art`): each paints in the wonder stamp's
// unit box on the plinth (sites/wonders.js). A landmark whose art is not here yet is not drawn on
// the map; the gallery shows it as a placeholder. docs/LANDMARK_ART.md says how to add one.
import { paintCasaLoma } from "./casaLoma.js";
import { paintConfederationBridge } from "./confederationBridge.js";
import { paintGreatBearLake } from "./greatBearLake.js";
import { paintLanseAuxMeadows } from "./lanseAuxMeadows.js";
import { paintMoraineLake } from "./moraineLake.js";
import { paintMountLogan } from "./mountLogan.js";
import { paintNiagaraFalls } from "./niagaraFalls.js";

export const LANDMARK_ART = {
  casaLoma: paintCasaLoma,
  confederationBridge: paintConfederationBridge,
  greatBearLake: paintGreatBearLake,
  lanseAuxMeadows: paintLanseAuxMeadows,
  moraineLake: paintMoraineLake,
  mountLogan: paintMountLogan,
  niagaraFalls: paintNiagaraFalls,
};

export const hasLandmarkArt = (id) => Object.hasOwn(LANDMARK_ART, id);

// The terrain sprite registry: each stamp name, its box (R units) and its painter.
import { SUBURB_ART } from "../city.js";
import { getSprite } from "../sprites.js";
import { paintBarn, paintPivot } from "./farm.js";
import { paintCracks, paintIce, paintMarsh } from "./ground.js";
import { paintHill } from "./hills.js";
import { paintMeadow } from "./meadow.js";
import { paintMesa } from "./mesas.js";
import { paintMountain } from "./mountains.js";
import { paintRidge } from "./ridge.js";
import { paintRocks, paintSage, paintTuft } from "./scrub.js";
import { paintDwarfShrub, paintShrub } from "./shrubs.js";
import { paintClump, paintTree } from "./trees.js";
import { paintTundra } from "./tundra.js";

// Boxes are in R units around the stamp's anchor (base point for upright art, hex centre for ground
// art).
const HEX_BOX = { x0: -0.92, y0: -1.02, x1: 0.92, y1: 1.02 };

const SPRITES = {
  clump: { box: { x0: -0.54, y0: -0.76, x1: 0.7, y1: 0.18 }, paint: paintClump },
  tree: { box: { x0: -0.2, y0: -0.6, x1: 0.32, y1: 0.1 }, paint: paintTree },
  mtn: { box: { x0: -1.0, y0: -1.46, x1: 1.12, y1: 0.26 }, paint: paintMountain },
  mesa: { box: { x0: -1.02, y0: -0.8, x1: 1.08, y1: 0.24 }, paint: paintMesa },
  hill: { box: { x0: -0.76, y0: -0.5, x1: 0.94, y1: 0.2 }, paint: paintHill },
  ridge: { box: { x0: -1.2, y0: -1.02, x1: 1.3, y1: 1.16 }, paint: paintRidge },
  tuft: { box: { x0: -0.17, y0: -0.26, x1: 0.2, y1: 0.06 }, paint: paintTuft },
  sage: { box: { x0: -0.17, y0: -0.17, x1: 0.26, y1: 0.07 }, paint: paintSage },
  shrub: { box: { x0: -0.2, y0: -0.2, x1: 0.28, y1: 0.07 }, paint: paintShrub },
  dwarfShrub: { box: { x0: -0.2, y0: -0.1, x1: 0.24, y1: 0.06 }, paint: paintDwarfShrub },
  rocks: { box: { x0: -0.22, y0: -0.2, x1: 0.32, y1: 0.07 }, paint: paintRocks },
  barn: { box: { x0: -0.3, y0: -0.36, x1: 0.42, y1: 0.09 }, paint: paintBarn },
  pivot: { box: { x0: -0.38, y0: -0.38, x1: 0.42, y1: 0.4 }, paint: paintPivot },
  meadow: { box: HEX_BOX, paint: paintMeadow },
  tundra: { box: HEX_BOX, paint: paintTundra },
  marsh: { box: HEX_BOX, paint: paintMarsh },
  suburbGround: SUBURB_ART.ground,
  suburbBuild: SUBURB_ART.build,
  ice: { box: HEX_BOX, paint: paintIce },
  cracks: { box: HEX_BOX, paint: paintCracks },
};

export function sprite(env, name, arg, v) {
  const key = `terrain:${name}:${arg}:${v}`;
  let spr = env.memo.get(key);
  if (!spr) {
    const def = SPRITES[name];
    spr = getSprite(key, env.upx, def.box, (g, upx) => def.paint(g, upx, v, arg));
    env.memo.set(key, spr);
  }
  return spr;
}

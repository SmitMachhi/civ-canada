// The trailer's output choices: picture size and frame rate. The composition is always the logical
// 1920×1080 frame of storyboard.js; the size only says how many pixels draw it (frames.js).
//
//   resolveOptions({size, fps, ss}) → {size, px, fps, ss}
import { FPS } from "./storyboard.js";

/** size → output pixels per logical pixel */
export const SIZES = { "1920x1080": 1, "3840x2160": 2 };
export const FPS_CHOICES = [30, 60];

/** Missing choices are the defaults: 1920x1080, 30 fps. ss is the supersampling of the map render
 *  (px × ss times the logical frame, scaled down into the output): 2 at 1920x1080 (a 3840×2160
 *  map canvas), 1 at 3840x2160, where the map is already drawn at 3840×2160 and a further 2×
 *  would be 7680×4320 for the same look. */
export function resolveOptions({ size = "1920x1080", fps = FPS, ss } = {}) {
  const px = SIZES[size];
  if (!px) {
    throw new Error(`size ${size}: use ${Object.keys(SIZES).join(" or ")}`);
  }
  if (!FPS_CHOICES.includes(fps)) {
    throw new Error(`fps ${fps}: use ${FPS_CHOICES.join(" or ")}`);
  }
  return { size, px, fps, ss: ss ?? (px === 1 ? 2 : 1) };
}

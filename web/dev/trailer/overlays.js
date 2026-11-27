// Trailer overlays, drawn in output pixels (1920×1080) on top of the rendered map: title and end
// cards, captions, chips, the lens legend (cards.js), the City View panel (cityPanel.js) and the
// moving caravans on trade routes (caravans.js). Canvas 2D only, using the app's own icon and
// citizen painters.
export { clamp01, easeInOut, easeOut, lerp, smooth, win } from "./ease.js";
export { SANS, SERIF, darken, vignette } from "./paint.js";
export { caption, chip, endCard, pulseRing, titleCard } from "./cards.js";
export { lensLegend } from "./lensLegend.js";
export { cityPanel } from "./cityPanel.js";
export { caravans, routeGlow } from "./caravans.js";

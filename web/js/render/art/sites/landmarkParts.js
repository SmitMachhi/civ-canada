// Ground helpers for the landmark sites (sites/landmarks.js). Unit coordinates: the plinth top
// is the ellipse (0, 0.36) rx 0.98 ry 0.34; art stands from about y -1.4 to the plinth.

/**
 * The plinth's ground plane in the map's angled view: ground point (u, v), each in -0.7..0.7
 * (u runs to the lower right, v to the lower left, like city/iso.js), to unit screen coordinates.
 * The square |u|, |v| <= 0.7 fills the plinth top; heights are drawn straight up (y - h).
 */
export const plinthIso = (u, v) => [(u - v) * 0.69, 0.36 + (u + v) * 0.24];

/** Corners [N, E, S, W] of a box footprint centred at ground (u, v), half sizes a (u), b (v). */
export function plinthFoot(u, v, a, b) {
  return [plinthIso(u - a, v - b), plinthIso(u + a, v - b), plinthIso(u + a, v + b),
    plinthIso(u - a, v + b)];
}

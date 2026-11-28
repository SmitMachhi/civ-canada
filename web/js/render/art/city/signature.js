// City signatures: one landmark drawn on a city's own tile (Parliament Hill on Ottawa's, the CN
// Tower on Toronto's). Which city carries which piece comes from data/landmarks.json
// `signatures` ({city, art}); a city record may also name one itself (`signature`, the gallery).
//
// A signature piece is an object:
//   extent(R, Rpx) → C      its unit C.q and ground (km round the hex centre), stable per zoom
//   reserved(u, v, L, C)    true for a street block (centre u, v, pitch L) that the piece covers
//   ground(p, C)            paints the piece's ground under everything that stands
//   items(p, C) → [{y, draw()}]  what stands, sorted with the city's own buildings by y
//   skyline                 cap on the other buildings' height (fraction of R), or null
// Pieces keep the tile's anchor (the hex centre) and its sprite box, so banners, plaques and the
// street grid around them do not move.
import { chateauFrontenac } from "./chateauFrontenac.js";
import { cnTower } from "./cnTower.js";
import { olympicStadium } from "./olympicStadium.js";
import { parliamentHill } from "./parliamentHill.js";

export const SIGNATURES = {
  parliamentHill,
  cnTower,
  chateauFrontenac,
  olympicStadium,
};

const byCity = new Map(); // city id → art id

/** Takes landmarks.json `signatures`; a row whose art is not drawn yet is skipped. */
export function setCitySignatures(rows) {
  byCity.clear();
  for (const r of rows || []) {
    if (SIGNATURES[r.art]) {
      byCity.set(String(r.city), r.art);
    }
  }
}

/**
 * The art id of a city's signature, or null. The national capital keeps Parliament Hill, drawn
 * on its tile before the landmark list existed, whether or not it ranks among the ten.
 */
export function signatureId(city) {
  const id = city.signature ?? byCity.get(String(city.id))
    ?? (city.capital ? "parliamentHill" : null);
  return SIGNATURES[id] ? id : null;
}

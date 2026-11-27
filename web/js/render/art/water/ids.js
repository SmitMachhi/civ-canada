// Water ids of world.json (0 land, 1 ocean, 2 coast, 3 lake) and the one lake colour.

export const WATER_OCEAN = 1, WATER_COAST = 2, WATER_LAKE = 3;

/**
 * Lakes: one brighter, fresher blue than the coastal sea (and the same family as the rivers), so a
 * lake two hexes wide still reads as water at mid zoom.
 */
export const LAKE_RGB = [64, 146, 202];
export const LAKE_CSS = `rgb(${LAKE_RGB.join(",")})`;

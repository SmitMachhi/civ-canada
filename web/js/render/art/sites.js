// Sites on hexes: military installations as forts, restricted ground (the big training and test
// ranges), wonder tiles (national parks, research universities, landmarks), protected land around
// big parks, and wonder plaques. All original art drawn in code; painted once per (kind, size
// bucket) into sprites (render/art/sprites.js) and stamped into the CACHED static map by
// ext/layers/ (never per frame).
//
//   FORT_KINDS, fortKind(component)
//     → "army" | "navy" | "air" | "marines" | "guard" | "air_guard" | "reserve" | "other"
//   drawFort(ctx, kind, x, y, size, {tier, joint, muted, coastal})
//     size = glyph width in ctx user units
//   drawRestricted(ctx, hatch, vp, o)
//     hatched hexes + dashed boundary (see prepareCellSet)
//   prepareCellSet(w, cells) → {path: Path2D, edges: Path2D, bbox}
//     hex area and its outer boundary, world km
//   drawProtected(ctx, set, vp, o)
//     protected land: soft green wash + dotted boundary
//   WONDER_KINDS, WONDER_MOTIFS, MOTIF_LABELS, drawWonder(ctx, kind, x, y, size, {rank, motif,
//     variant})
//   drawPlaque(ctx, text, x, y, {kind, sub, scale})
//     screen-space name plate (css px)

export { FORT_KINDS, drawFort, fortKind, isAirfieldName } from "./sites/forts.js";
export { drawProtected, drawRestricted, prepareCellSet } from "./sites/land.js";
export { drawPlaque } from "./sites/plaque.js";
export { MOTIF_LABELS, WONDER_KINDS, WONDER_MOTIFS, drawWonder } from "./sites/wonders.js";

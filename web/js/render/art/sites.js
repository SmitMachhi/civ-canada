// Sites on hexes: National Defence properties as forts, restricted ground (large Defence land),
// wonder tiles (national parks, research universities, historic sites), protected land around
// big parks, and wonder plaques. All original art drawn in code; painted once per (kind, size
// bucket) into sprites (render/art/sprites.js) and stamped into the CACHED static map by
// ext/layers/ (never per frame).
//
//   drawFort(ctx, x, y, size, {tier})
//     one National Defence fort glyph; size = glyph width in ctx user units
//   drawRestricted(ctx, hatch, vp, o)
//     hatched hexes + dashed boundary (see prepareCellSet)
//   prepareCellSet(w, cells) → {path: Path2D, edges: Path2D, bbox}
//     hex area and its outer boundary, world km
//   drawProtected(ctx, set, vp, o)
//     protected land: soft green wash + dotted boundary
//   WONDER_KINDS, WONDER_MOTIFS, MOTIF_LABELS, drawWonder(ctx, kind, x, y, size, {rank, motif})
//   drawPlaque(ctx, text, x, y, {kind, sub, scale})
//     screen-space name plate (css px)

export { drawFort } from "./sites/forts.js";
export { drawProtected, drawRestricted, prepareCellSet } from "./sites/land.js";
export { drawPlaque } from "./sites/plaque.js";
export { MOTIF_LABELS, WONDER_KINDS, WONDER_MOTIFS, drawWonder } from "./sites/wonders.js";
export { LANDMARK_ART, hasLandmarkArt } from "./sites/landmarks.js";

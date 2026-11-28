// Ground-cover planning for a land cell that is not forest: farmland, marsh, suburbs, ice, barren
// rock, shrubland, grassland and tundra, then scattered trees.
import { COVER } from "../../../terrain.js";
import { byLod } from "../lod.js";

/** Ground cover of a cell (mid zoom and closer). c: the cell traits of plan.js, with its spots. */
export function planCover(c) {
  const { vary, up, flat, cv, near, onHill, onTops } = c;
  switch (cv) {
    case COVER.CROP:
      planCrop(c);
      break;
    case COVER.WETLAND:
      if (!onHill) {
        flat("marsh", "", vary(120, 8));
      }
      break;
    case COVER.URBAN:
      // Suburbs (render/art/city.js SUBURB_ART): lawn, winding roads and cul-de-sacs, houses and
      // tree clumps.
      if (!onHill) {
        flat("suburbGround", "", vary(130, 8));
        up("suburbBuild", "", vary(130, 8), 0, 0, 1, 0);
      } else if (near) {
        onTops(1, 132, (px, py, z) => {
          up("suburbBuild", "small", vary(130, 8), px, py + 0.1, 0.7, z);
        });
      }
      break;
    case COVER.ICE:
      if (!onHill) {
        flat("ice", "", vary(140, 6));
      }
      break;
    case COVER.BARREN:
      planBarren(c);
      break;
    case COVER.SCRUB:
      planScrub(c);
      break;
    case COVER.GRASS:
      planGrass(c);
      break;
    case COVER.TUNDRA:
      planTundra(c);
      break;
    default:
      break;
  }
}

// Centre pivots: on dry cropland, where native grass still covers a quarter of the hex (the
// semi-arid southern prairie, where irrigation pays), about one hex in four; elsewhere rare.
const PIVOT_GRASS = 25, PIVOT_DRY = 0.25, PIVOT_ELSEWHERE = 0.02;

function planCrop({ w, i, h, vary, up, flat, near, onHill, onTops }) {
  // The fields themselves are the world-anchored pattern (drawFields); here: pivots and
  // farmsteads.
  const grass = w.pct?.grass ? w.pct.grass[i] : 0;
  if (!onHill && h(105) < (grass >= PIVOT_GRASS ? PIVOT_DRY : PIVOT_ELSEWHERE)) {
    const two = h(106) < 0.35;
    const P = two ? [[-0.3, -0.16], [0.3, 0.24]] : [[0, 0.04]];
    P.forEach(([px, py], k) => {
      const x = px + (h(109 + k) - 0.5) * 0.3, y = py + (h(111 + k) - 0.5) * 0.24;
      flat("pivot", "", vary(107 + k, 6), x, y, 0.85 + h(113 + k) * 0.3);
    });
  }
  if (near && h(101) < 0.3) {
    if (onHill) {
      onTops(1, 115, (px, py, z) => up("barn", "", vary(102, 4), px, py, 0.8, z));
    } else {
      up("barn", "", vary(102, 4), (h(103) - 0.5) * 0.7, 0.1 + (h(104) - 0.5) * 0.5, 1);
    }
  }
}

function shrubKind(t) {
  if (t < 0.6) {
    return "shrub";
  }
  return t < 0.9 ? "dwarfShrub" : "rocks";
}

// Barren: Arctic and alpine rock, frost-shattered ground and boulders (barren.js), never desert.
function planBarren({ h, vary, up, flat, lod, near, close, onHill, onTops, spots }) {
  if (!onHill) {
    flat("fellfield", lod, vary(150, 6));
    let nRocks = 1;
    if (near) {
      nRocks = close ? 4 : 3;
    }
    spots(nRocks, 160).forEach(([px, py], k) => {
      up("rocks", "", vary(170 + k, 6), px, py, 0.9 + h(180 + k) * 0.3);
    });
  } else {
    onTops(near ? 2 : 1, 160, (px, py, z, k) => {
      up("rocks", "", vary(170 + k, 6), px, py, 0.8 + h(180 + k) * 0.3, z);
    });
  }
}

function planScrub({ h, vary, up, flat, lod, near, close, onHill, onTops, spots }) {
  // Northern and temperate shrubland: willow and alder clumps, dwarf shrubs and a few boulders.
  if (onHill) {
    if (!near) {
      return;
    }
    onTops(close ? 3 : 2, 200, (px, py, z, k) => {
      const kind = h(220 + k) < 0.8 ? "shrub" : "rocks";
      up(kind, "", vary(240 + k, 6), px, py, 0.8 + h(260 + k) * 0.3, z);
    });
    return;
  }
  if (near) {
    flat("meadow", "n", vary(270, 6));
  }
  const n = byLod(lod, 3, 5, 8);
  spots(n, 200).forEach(([px, py], k) => {
    const t = h(220 + k);
    const kind = shrubKind(t);
    up(kind, "", vary(240 + k, 6), px, py, 0.85 + h(260 + k) * 0.3);
  });
}

function planTundra({ h, vary, up, flat, lod, near, close, onHill, onTops, spots }) {
  // Low tundra: the ground stamp (lichen, moss, ponds, hummocks) and mats of dwarf shrubs.
  if (onHill) {
    if (!near) {
      return;
    }
    onTops(close ? 3 : 2, 500, (px, py, z, k) => {
      up("dwarfShrub", "", vary(510 + k, 6), px, py, 0.9 + h(520 + k) * 0.3, z);
    });
    return;
  }
  flat("tundra", lod, vary(530, 8));
  const n = byLod(lod, 2, 4, 7);
  spots(n, 540).forEach(([px, py], k) => {
    const kind = close && k === 0 && h(560) < 0.5 ? "rocks" : "dwarfShrub";
    up(kind, "", vary(570 + k, 6), px, py, 0.85 + h(580 + k) * 0.3);
  });
}

function planGrass({ h, vary, up, flat, lod, near, close, onHill, onTops, spots }) {
  if (onHill) {
    if (!near) {
      return;
    }
    onTops(close ? 3 : 2, 280, (px, py, z, k) => {
      const kind = close && k === 0 ? "flowers" : "";
      up("tuft", kind, vary(290 + k, 6), px, py, 0.85 + h(300 + k) * 0.2, z);
    });
    return;
  }
  // A meadow underlay (grass strokes, wildflower patches, a few stones), then tufts in little
  // groups.
  if (near) {
    flat("meadow", close ? "c" : "n", vary(270, 6));
  }
  const groups = byLod(lod, 2, 3, 5);
  spots(groups, 280).forEach(([px, py], k) => {
    const m = lod === "mid" ? 1 : 1 + (h(310 + k) < 0.6) + (close && h(312 + k) < 0.5);
    for (let q = 0; q < m; q++) {
      const ox = q ? (h(320 + k * 3 + q) - 0.5) * 0.2 : 0;
      const oy = q ? (h(340 + k * 3 + q) - 0.3) * 0.1 : 0;
      const kind = close && (k + q) % 3 === 0 ? "flowers" : "";
      const f = (q ? 0.72 : 0.92) + h(300 + k) * 0.2;
      up("tuft", kind, vary(290 + k * 3 + q, 6), px + ox, py + oy, f);
    }
  });
}

/** Scattered trees in non-forest cells (woodlots, hedgerows, riparian strips). */
export function planScatter({ h, vary, up, cv, elev, forestPct, near, onHill, onTops, spots }) {
  if (forestPct < 20) {
    return;
  }
  const north = cv === COVER.SCRUB || cv === COVER.TUNDRA;
  const kind = north || elev > 1500 ? "conif" : "decid";
  if (onHill) {
    onTops(near && forestPct >= 30 ? 2 : 1, 410, (px, py, z, k) => {
      const clump = kind === "conif" ? "conif" : "mixed";
      up("clump", clump, vary(410 + k, 8), px, py + 0.04, 0.55 + h(430 + k) * 0.12, z);
    });
  } else {
    const n = near ? Math.min(3, Math.round(forestPct / 18)) : 1;
    spots(n, 400, 7).forEach(([px, py], k) => {
      up("tree", kind, vary(420 + k, 6), px, py, 0.8 + h(440 + k) * 0.25);
    });
  }
}

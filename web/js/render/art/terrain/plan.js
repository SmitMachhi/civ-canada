// Stamp planning: which sprites a land cell gets, where, and at what size and depth.
import { hash01 } from "../../../hex.js";
import { COVER } from "../../../terrain.js";
import { FOREIGN } from "../../../world.js";
import { cityIsDot, metroSpill } from "../city.js";
import { atLeast } from "../lod.js";
import { planCover, planScatter } from "./cover.js";
import { FOREIGN_ALPHA } from "./fill.js";
import { inGreatBasin } from "./geo.js";
import { sprite } from "./registry.js";
import { planHills, planMountains } from "./relief.js";

// Candidate spots for small stamps (R units): centre, an inner ring and an outer ring.
const SIXTH = [0, 1, 2, 3, 4, 5];
const SPOTS = [[0, 0.05]]
  .concat(SIXTH.map((k) => [
    Math.cos(k * (Math.PI / 3) + Math.PI / 6) * 0.38,
    Math.sin(k * (Math.PI / 3) + Math.PI / 6) * 0.34 + 0.08,
  ]))
  .concat(SIXTH.map((k) => [
    Math.cos(k * (Math.PI / 3)) * 0.6, Math.sin(k * (Math.PI / 3)) * 0.46 + 0.1,
  ]));

// Forest clump layouts by count (R units, clump base points).
const CLUMPS = [
  [],
  [[0, 0.22]],
  [[-0.3, -0.02], [0.3, 0.32]],
  [[-0.32, -0.18], [0.34, -0.08], [0, 0.44]],
  [[-0.36, -0.28], [0.34, -0.26], [-0.3, 0.32], [0.36, 0.4]],
  [[-0.38, -0.3], [0.3, -0.38], [0.02, 0.08], [-0.38, 0.44], [0.42, 0.4]],
];

export function planCell(env, i) {
  const { w, lod } = env;
  if (w.water[i]) return;
  const city = w.cityByCell.get(i);
  const s = stampers(env, i);
  if (isTiled(w, i, city, env.Rpx)) {
    // A full city tile covers the middle of the cell; its feathered edge fades into suburban lawn
    // and streets.
    const suburb = w.cover[i] === COVER.URBAN && atLeast(lod, "mid");
    if (suburb) s.flat("suburbGround", "", s.vary(130, 8));
    return;
  }
  const c = cellTraits(env, i, city, s);
  // Basin and range: in the Great Basin about a third of the "mountain" hexes are drawn as the
  // basin between two ranges (sage flats and a dry lake), so the ranges read as separate
  // north–south ridges, not a carpet of peaks.
  if (c.rel >= 2 && c.desert && !c.snowy && !city && inGreatBasin(w, i) && c.h(61) < 0.32) {
    return planBasin(c);
  }
  if (c.rel >= 2) return planMountains(c);
  // tops: spots on the hills where small stamps can sit ([x, y, z, spread]); null on flat ground.
  const tops = c.rel === 1 ? planHills(c) : null;
  // a city dot keeps only its relief; forest ridges carry their own trees
  if (city || tops?.ridge) return;
  addSpots(c, tops);
  if (c.isForest && c.forestPct >= 20 && !c.onHill) return planForest(c);
  if (!c.mid) return; // far: texture, fields, relief and forests only
  planCover(c);
  planScatter(c);
}

function isTiled(w, i, city, Rpx) {
  const spill = metroSpill(w).get(i);
  return (city && !cityIsDot(city, Rpx))
    || (spill && !cityIsDot(spill, Rpx) && !cityIsDot(spill.of, Rpx));
}

/** The cell's hash helpers and stamp pushers: up() for upright art, flat() for ground art. */
function stampers(env, i) {
  const { w, R } = env;
  const x = w.grid.cx(i), y = w.grid.cy(i);
  const a = w.raw.owner[i] === FOREIGN ? FOREIGN_ALPHA : 1;
  const h = (salt) => hash01(i, salt);
  const vary = (salt, n) => Math.floor(h(salt) * n) % n;
  const put = (list, name, arg, v, px, py, f = 1, z = py) => list.push({
    spr: sprite(env, name, arg, v), x: x + px * R, y: y + py * R, k: R * f, a, z: y + z * R,
  });
  const up = (name, arg, v, px, py, f, z) => put(env.upright, name, arg, v, px, py, f, z);
  const flat = (name, arg, v, px = 0, py = 0, f = 1) => put(env.ground, name, arg, v, px, py, f);
  return { h, vary, up, flat };
}

function cellTraits(env, i, city, { h, vary, up, flat }) {
  const { w, lod } = env;
  const rel = w.relief[i], cv = w.cover[i];
  const elev = w.raw.elev[i];
  const isForest = cv === COVER.DECIDUOUS || cv === COVER.EVERGREEN || cv === COVER.MIXED;
  const forestPct = w.pct?.forest ? w.pct.forest[i] || 0 : isForest ? 70 : 0;
  const desert = cv === COVER.SCRUB || cv === COVER.BARREN;
  // Snow from absolute height: the highest sample in the hex (world.json elev_max) catches ranges
  // like the Sierra Nevada whose mean is held down by their valleys. Arid ranges stay bare below
  // ~3200 m.
  const emax = w.raw.elev_max ? w.raw.elev_max[i] : elev;
  const snowy = cv === COVER.ICE || rel === 3
    || (desert ? elev > 3000 || emax > 3200 : elev > 2400 || emax > 3000);
  // the tallest summits get the big snow-capped peak
  const alpine = rel === 3 || (rel === 2 && emax > 3500);
  const near = atLeast(lod, "near"), mid = atLeast(lod, "mid"), close = lod === "close";
  return {
    w, i, h, vary, up, flat, rel, cv, elev, alpine, isForest, forestPct, desert, snowy,
    near, mid, close, lod, city, bridges: env.bridges,
  };
}

function planBasin({ h, vary, up, flat, mid, lod }) {
  flat("cracks", "", vary(62, 6), (h(63) - 0.5) * 0.3, (h(64) - 0.5) * 0.3, 0.7 + h(65) * 0.3);
  if (!mid) return;
  const n = lod === "mid" ? 2 : lod === "near" ? 4 : 6;
  for (let k = 0; k < n; k++) {
    const px = (h(80 + k) - 0.5) * 1.1, py = (h(90 + k) - 0.5) * 1.0;
    up(h(66 + k) < 0.8 ? "sage" : "rocks", "", vary(70 + k, 6), px, py, 0.8 + h(100 + k) * 0.3);
  }
}

/** Adds onHill, onTops(n, salt, fn) (spots on the hill tops) and spots(n, salt, start) to c. */
function addSpots(c, tops) {
  const { i, h } = c;
  c.onHill = !!tops;
  const hillSpot = (k, salt) => {
    const t = tops[k % tops.length];
    return [
      t[0] + (h(salt + k) - 0.5) * t[3], t[1] + (h(salt + 20 + k) - 0.5) * 0.05,
      t[2] + 0.001 * (k + 1),
    ];
  };
  c.onTops = (n, salt, fn) => {
    if (tops?.length) for (let k = 0; k < n; k++) fn(...hillSpot(k, salt), k);
  };
  c.spots = (n, salt, start = 0) => {
    const idx = SPOTS.map((_, k) => k).slice(start);
    idx.sort((p, q) => hash01(i, salt + p) - hash01(i, salt + q));
    return idx.slice(0, n).map((k, j) => [
      SPOTS[k][0] + (hash01(i, salt + 40 + j) - 0.5) * 0.1,
      SPOTS[k][1] + (hash01(i, salt + 60 + j) - 0.5) * 0.08,
    ]);
  };
}

/** Forests on flat ground: clumps of trees, more and smaller as the zoom grows. */
function planForest({ h, vary, up, cv, elev, forestPct, lod, close, spots }) {
  const d = forestPct / 100;
  const n = lod === "far" ? (d >= 0.45 ? 1 : 0)
    : lod === "mid" ? (d >= 0.6 ? 3 : 2)
      : lod === "near" ? (d >= 0.6 ? 4 : d >= 0.4 ? 3 : 2)
        : d >= 0.6 ? 5 : 3;
  const kind = cv === COVER.DECIDUOUS ? "decid"
    : cv === COVER.EVERGREEN ? (elev > 2200 ? "conifsnow" : "conif") : "mixed";
  const L = CLUMPS[n] || [];
  const f = lod === "far" ? 1.3 : 1;
  L.forEach(([px, py], k) => {
    const x = px + (h(30 + k) - 0.5) * 0.1, y = py + (h(40 + k) - 0.5) * 0.06;
    up("clump", kind, vary(20 + k, 8), x, y, f * (0.88 + h(50 + k) * 0.22));
  });
  if (close) {
    spots(3, 300, 7).forEach(([px, py], k) => {
      const tree = kind === "decid" || (kind === "mixed" && k % 2) ? "decid" : "conif";
      up("tree", tree, vary(60 + k, 6), px, py, 0.8 + h(70 + k) * 0.2);
    });
  }
  if (cv === COVER.DECIDUOUS && close) {
    spots(2, 320).forEach(([px, py], k) => up("tuft", "", vary(80 + k, 6), px, py, 0.9));
  }
}

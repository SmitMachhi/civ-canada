// The trailer's opening shots: the title over all of Canada, the terrain of the Rockies between
// Calgary and Kamloops, and the largest city.
import { titleCard, caption, pulseRing, vignette, darken, win, smooth, lerp,
    clamp01 } from "./overlays.js";
import { camAt, between, easeOutQ, glide } from "./moves.js";
import { money, people, srcLabel } from "./facts.js";

// 1. Title over the whole map, slow push-in. The map is already half lit on frame 0.
function titleShot(B) {
  const { F, T, W, H, cfg, WIDE } = B;
  const { land, homeRpx } = F;
  B.shot({
    id: "title", t0: 0, t1: T.ROCK + 0.2,
    render: (t) => [{ view: { ...camAt({ x: land.cx, y: land.cy, rpx: homeRpx * 0.98 },
      { x: land.cx + 40, y: land.cy - 10, rpx: homeRpx * 1.1 }, t / 3.3), ...WIDE } }],
    overlay(ctx, t) {
      darken(ctx, W, H, 0.42);
      vignette(ctx, W, H, 0.85);
      titleCard(ctx, W, H, cfg, win(t, -0.5, T.ROCK + 0.15, 0.9, 0.4), clamp01((t + 0.4) / 1.6));
    },
  });
}

// 2. Terrain: across the Rockies from the Calgary side towards Kamloops (a slow drift and push).
function terrainShot(B) {
  const { F, T, W, H } = B;
  const cal = F.city("Calgary"), kam = F.city("Kamloops");
  const a = { ...between(cal, kam, 0.2), rpx: 30 }, b = { ...between(cal, kam, 0.55), rpx: 37 };
  const ROCK_T = T.CITIES - T.ROCK;
  const sources = [F.src.get("etopo"), F.src.get("landcover_2020")].filter(Boolean);
  B.shot({
    id: "rockies", t0: T.ROCK, trans: "dip", t1: T.CITIES,
    render: (t) => [{ view: camAt(a, b, glide(t / (ROCK_T + 0.2))) }],
    overlay(ctx, t) {
      caption(ctx, W, H, {
        kicker: "Terrain",
        title: "Every hex from real data",
        sub: "Elevation and land cover paint the map",
        source: sources.map(srcLabel).join(" · "),
      }, win(t, 0.45, ROCK_T + 0.05, 0.45, 0.3), clamp01((t - 0.45) / 0.6));
    },
  });
}

// 3. Cities: along the corridor from Kingston into the largest city (cities.json is sorted by
// population). The push lands close on its tile, in the clear upper right of the frame, away from
// the caption block at the bottom left.
function citiesShot(B) {
  const { F, T, W, H, data, stage } = B;
  const big = data.cities[0];
  const start = F.city("Kingston");
  const CITY_T = T.LENS - T.CITIES;
  const end = { x: big.x - 83, y: big.y + 9, rpx: 96 };
  // a slow westward drift (km/s) under the whole move, so the camera never parks before the
  // pull-out
  const DRIFT = -10;
  // position and zoom share one ease (a long settle, the city is in place before its caption);
  // the drift keeps the camera moving through the settle
  const cam = (t) => {
    const k = easeOutQ(t / CITY_T);
    return { x: lerp(start.x, end.x, k) + DRIFT * (t - CITY_T), y: lerp(start.y, end.y, k),
      rpx: Math.exp(lerp(Math.log(28), Math.log(end.rpx), k)) };
  };
  const capA = (t) => win(t, 1.3, CITY_T - 0.05, 0.5, 0.4);
  // while the caption is up, the banners of cities whose tiles lie under it (output px) are held
  // back, so no plate runs through its words
  const underCaption = (x, y) => x * stage.dpr < 1150 && y * stage.dpr > 800;
  B.shot({
    id: "cities", t0: T.CITIES, trans: "punch", t1: T.LENS,
    render: (t) => [{ view: { ...cam(t), hideAt: capA(t) > 0.02 ? underCaption : null } }],
    overlay(ctx, t, frame) {
      const a = capA(t);
      const [sx, sy] = frame.toScreen(big.x, big.y);
      pulseRing(ctx, sx, sy, frame.cam.scale * stage.R * 1.5 * 2.2, a, t);
      caption(ctx, W, H, {
        kicker: "Cities",
        title: big.name,
        sub: `${money(big.gdp)} GDP · ${people(big.population)} people`,
        source: `GDP: Statistics Canada ${big.gdp_year} · population: ${data.nation.vintage}`,
      }, a, clamp01((t - 1.3) / 0.6));
    },
  });
  return { big, end, DRIFT };
}

export function openingShots(B) {
  titleShot(B);
  terrainShot(B);
  return citiesShot(B);
}

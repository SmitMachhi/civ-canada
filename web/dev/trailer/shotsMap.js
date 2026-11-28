// The trailer's map shots: the lenses over all of Canada, then the tile improvements, Defence
// properties and wonders around Vancouver.
import { lensLegend, caption, chip, vignette, win, smooth, clamp01 } from "./overlays.js";
import { camAt, camZoom, glide } from "./moves.js";
import { int, srcLabel, stripParen } from "./facts.js";

// Lenses: pull out of the city to the whole map as the income lens washes in, then two more lenses
// while the camera drifts west to east.
const LENS_IDS = ["income", "bachelors", "density"];
const ZO = 1.0, LK = 0.4;

function lensPlan(B, prev) {
  const { F, T, stage } = B;
  const { land, homeRpx } = F;
  const LENSES = LENS_IDS.map((id) => stage.lensById.get(id)).filter(Boolean);
  const LENS_T = T.IMP - T.LENS, LD = (LENS_T - ZO) / LENSES.length;
  const lensA = { x: land.cx - 150, y: land.cy + 20, rpx: homeRpx * 1.04 };
  const lensB = { x: land.cx + 150, y: land.cy, rpx: homeRpx * 1.14 };
  // the pull-out starts with the city shot's drift and hands it over to the zoom
  const cam = (t) => {
    if (t >= ZO) {
      return camAt(lensA, lensB, clamp01((t - ZO) / (LENS_T - ZO)));
    }
    const c = camZoom(prev.end, lensA, smooth(t / ZO));
    return { ...c, x: c.x + prev.DRIFT * t * (1 - smooth(t / ZO)) };
  };
  // which lens is up at shot time t, and how far the change to the next one has got (0..1)
  const at = (t) => {
    const u = Math.max(0, t - ZO);
    const i = Math.min(LENSES.length - 1, Math.floor(u / LD));
    const k = i < LENSES.length - 1 ? smooth((u - (i + 1) * LD + LK) / LK) : 0;
    return { i, k };
  };
  return { LENSES, LENS_T, LD, lensA, lensB, cam, at };
}

function lensesShot(B, prev) {
  const { T, W, H, data, stage, F, WIDE } = B;
  const L = lensPlan(B, prev);
  const { LENSES, LENS_T, LD } = L;
  const fmt = stage.formatLensTick;
  const legendOf = (l) => ({ name: l.name, unit: l.unit, icon: l.icon, ramp: l.ramp,
    lo: fmt(l, 0, 0), hi: fmt(l, 1, 4) });
  B.shot({
    id: "lenses", t0: T.LENS, trans: "cut", t1: T.IMP,
    // musical cues (shot-local seconds, read by score.js): each new lens
    cues: LENSES.map((l, i) => (i === 0 ? 0.1 : ZO + i * LD - LK / 2)),
    render(t) {
      const cam = L.cam(t);
      if (t < ZO) {
        return [{ view: { ...cam } }, { view: { ...cam, lens: LENSES[0].id, ...WIDE },
          alpha: smooth((t - 0.1) / (ZO - 0.2)) }];
      }
      const { i, k } = L.at(t);
      const out = [{ view: { ...cam, lens: LENSES[i].id, ...WIDE } }];
      if (k > 0) {
        out.push({ view: { ...cam, lens: LENSES[i + 1].id, ...WIDE }, alpha: k });
      }
      return out;
    },
    overlay(ctx, t) {
      vignette(ctx, W, H, 0.5 * smooth(t / ZO)); // carried on (fading) by the next shot
      const { i, k } = L.at(t);
      const whole = win(t, 0.55, LENS_T - 0.05, 0.4, 0.3);
      lensLegend(ctx, W, H, legendOf(LENSES[i]), whole, k > 0 ? legendOf(LENSES[i + 1]) : null, k);
      const cur = LENSES[k > 0.5 ? i + 1 : i];
      const s = F.src.get(cur.source);
      caption(ctx, W, H, {
        kicker: "Lenses",
        title: `${data.lenses.lenses.length} lenses`,
        sub: "Colour the map by income, degrees, language, faith…",
        source: `${cur.name}: ${s ? srcLabel(s) : cur.source}`,
      }, whole, clamp01((t - 0.55) / 0.6));
    },
  });
  return L;
}

// The map layers coming in one by one, each with a chip that counts what the files hold.
function stagesOf(data) {
  const { infrastructure: infra, military: mil, wonders: won } = data;
  const year = infra.airports[0]?.year;
  return [
    { at: 1.05, on: { roads: true, rail: true }, chip: { icon: "t-road",
        label: "Highways & railways",
      sub: stripParen(infra.vintage.roads) } },
    { at: 1.75, on: { hubs: true }, chip: { icon: "t-airport",
        label: `${infra.airports.length} airports`,
      sub: `Passengers and cargo, Statistics Canada ${year}` } },
    { at: 2.45, on: { military: true }, chip: { icon: "m-fort",
      label: `${int(mil.installations.length)} Defence properties`,
          sub: stripParen(mil.vintage.properties) } },
    { at: 3.15, on: { wonders: true }, chip: { icon: "w-landmark",
        label: `${won.wonders.length} wonders`,
      sub: "Most-visited parks and places, top research universities" } },
  ];
}

function improvementsPlan(B, L) {
  const { F, T, data } = B;
  const van = F.city("Vancouver");
  const IMP_T = T.CITY - T.IMP, ZI = 1.0;
  const STAGES = stagesOf(data);
  const layersAt = (n) => Object.assign({}, ...STAGES.slice(0, n).map((s) => s.on));
  // the camera sits west of Vancouver: the pill column at top left lies over open water
  const a = { x: van.x - 159, y: van.y + 5, rpx: 62 };
  const b = { x: van.x - 135, y: van.y - 5, rpx: 72 };
  // the lens drift, km/s
  const v = { x: (L.lensB.x - L.lensA.x) / (L.LENS_T - ZO),
      y: (L.lensB.y - L.lensA.y) / (L.LENS_T - ZO) };
  const cam = (t) => {
    if (t >= ZI) {
      return camAt(a, b, glide((t - ZI) / (IMP_T - ZI + 0.35)));
    }
    const c = camZoom(L.lensB, a, smooth(t / ZI)), d = t * (1 - smooth(t / ZI));
    return { ...c, x: c.x + v.x * d, y: c.y + v.y * d };
  };
  return { IMP_T, ZI, STAGES, layersAt, cam };
}

function improvementsShot(B, L) {
  const { T, W, H, WIDE } = B;
  const P = improvementsPlan(B, L);
  const { IMP_T, ZI, STAGES, layersAt } = P;
  B.shot({
    id: "improvements", t0: T.IMP, trans: "cut", t1: T.CITY,
    cues: STAGES.map((s) => s.at + 0.1), // each map layer appearing (score.js rings a bell)
    render(t) {
      const cam = P.cam(t);
      if (t < ZI) {
        return [{ view: { ...cam } }, { view: { ...cam, lens: L.LENSES[L.LENSES.length - 1].id,
            ...WIDE },
          alpha: 1 - smooth((t - 0.15) / (ZI - 0.3)) }];
      }
      let n = 0;
      while (n < STAGES.length && t >= STAGES[n].at + 0.45) {
        n++;
      }
      const out = [{ view: { ...cam, layers: layersAt(n) } }];
      if (n < STAGES.length && t > STAGES[n].at) {
        out.push({ view: { ...cam, layers: layersAt(n + 1) },
            alpha: smooth((t - STAGES[n].at) / 0.45) });
      }
      return out;
    },
    overlay(ctx, t) {
      vignette(ctx, W, H, 0.5 * (1 - smooth(t / (ZI * 0.8))));
      let y = 70;
      for (const s of STAGES) {
        const a = win(t, s.at, IMP_T - 0.1, 0.4, 0.3);
        if (a > 0) {
          chip(ctx, 80 - (1 - smooth((t - s.at) / 0.4)) * 40, y, s.chip, a, { size: 0.9 });
        }
        y += 86;
      }
    },
  });
  return P;
}

export function mapShots(B, prev) {
  const L = lensesShot(B, prev);
  return improvementsShot(B, L);
}

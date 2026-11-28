// The trailer's city screen: fly from Vancouver over the Rockies to Calgary and open its City View,
// with a panel of its citizens (citizens.json), districts and city type (districts.json).
import { cityPanel, win, smooth, clamp01 } from "./overlays.js";
import { badgeOf, cityDistricts } from "../../js/ext/cityView/districts.js";
import { camAt, camFly, smoother } from "./moves.js";
import { int, moneyShort, oneIn, peopleShort } from "./facts.js";

// The workforce group that glows: the city's strongest specialist (citizens.json), else the group
// whose share is furthest above Canada's.
function glowGroup(cit, nat) {
  const spec = (cit.specialists || []).find((s) => s.row === "workforce" && s.ratio > 1);
  if (spec) {
    return { key: spec.key, share: spec.share, national: spec.national };
  }
  const w = cit.workforce, n = nat.workforce;
  const ratio = (k) => w.shares[k] / n.shares[k];
  const key = Object.keys(w.shares).filter((k) => n.shares[k] > 0)
    .sort((a, b) => ratio(b) - ratio(a))[0];
  return ratio(key) > 1 ? { key, share: w.shares[key], national: n.shares[key] } : null;
}

// The number the district's map plaque shows: for a district that passes through one speciality,
// that speciality's location quotient; else the district's own, with its strongest speciality.
const lqLine = (d) => {
  if (d.via === "specialty" && d.sub_lq != null) {
    return `${d.subName}: ${d.sub_lq.toFixed(1)}× Canada's share of workers`;
  }
  if (d.lq == null) {
    return d.subName || "";
  }
  const sub = d.subName ? `${d.subName.charAt(0).toLowerCase()}${d.subName.slice(1)}` : "";
  const lead = sub ? ` · led by ${sub}` : "";
  return `${d.lq.toFixed(1)}× Canada's share of workers${lead}`;
};

function panelOf(data, city) {
  const cz = data.citizens;
  const cit = cz.cities[city.id];
  const groups = cz.groups.workforce;
  const figs = (fig) => groups.flatMap((g) => Array(fig[g.key] || 0).fill(g.key));
  const glow = glowGroup(cit, cz.national);
  const label = glow ? groups.find((g) => g.key === glow.key)?.label : null;
  const badge = badgeOf(data.districts, city.id);
  const ratio = (share) => (glow ? `${oneIn(share)} workers` : "");
  return {
    name: city.name,
    full: city.full,
    badge: badge && badge.district ? { label: badge.label, color: badge.color, icon: badge.icon }
        : null,
    stats: [[peopleShort(city.population), "people"], [moneyShort(city.gdp),
        `GDP ${city.gdp_year}`],
      [`$${int(city.median_income)}`, "household income"]],
    highlight: glow ? `Glowing: ${label.toLowerCase()}` : "",
    rows: [
      { label: city.name, figs: figs(cit.workforce.figures), hi: glow?.key,
          ratio: ratio(glow?.share) },
      { label: "Canada", figs: figs(cz.national.workforce.figures), hi: glow?.key,
        ratio: ratio(glow?.national) },
    ],
    districts: cityDistricts(data.districts, city.id).slice(0, 2)
      .map((d) => ({ icon: d.icon, name: d.name, line: lqLine(d) })),
    source: `Statistics Canada: ${cz.vintage}, GDP ${city.gdp_year}, `
      + "labour force by where it lives",
  };
}

const FLY = 1.7, CITY_IN = 0.6;

function cityCams(B, bb) {
  const { F, W, stage } = B;
  // frame: the metro in the left part of the frame (the panel covers the right 45%)
  const mapW = (W - 820 - 56) / stage.dpr; // css px of open map on the left
  const fitRpx = Math.min((mapW * 0.8) / (bb.x1 - bb.x0),
      (F.css.h * 0.7) / (bb.y1 - bb.y0)) * stage.R;
  const at = (rpx) => {
    const s = rpx / stage.R;
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    return { x: cx + (F.css.w / 2 - mapW / 2) / s, y: cy + 10 / s, rpx };
  };
  return { a: at(fitRpx * 0.95), b: at(fitRpx * 1.07) };
}

export function cityShot(B, imp) {
  const { T, W, H, data, stage } = B;
  const city = B.F.city("Calgary");
  const cv = stage.cityView(city.id);
  const panel = panelOf(data, city);
  const CITY_T = T.TRADE - T.CITY;
  const { a, b } = cityCams(B, cv.model.bbox);
  const climb = (t) => camFly(imp.cam(imp.IMP_T), a, smoother(t / FLY), 4);
  // after the flight the camera keeps pushing in, gathering speed into the cut
  const push = (t) => camAt(a, b,
      ((u) => 0.5 * u + 0.5 * u * u)(clamp01((t - FLY) / (CITY_T - FLY))));
  B.shot({
    id: "city", t0: T.CITY, trans: "cut", t1: T.TRADE,
    cues: [FLY - CITY_IN, 1.3], // the city screen opening, the panel coming up
    render(t) {
      const cam = t < FLY ? climb(t) : push(t);
      const on = smooth((t - (FLY - CITY_IN)) / CITY_IN);
      const cityAnimMs = Math.max(0, t - (FLY - CITY_IN)) * 1000;
      if (on >= 1) {
        return [{ view: { ...cam, city: city.id, cityAnimMs } }];
      }
      // the Vancouver layers (roads, airports, …) carry over the cut and fade during the climb
      // (province names stay off during the climb: at mid-height they would fill the frame)
      const layers = imp.layersAt(imp.STAGES.length);
      const out = [{ view: { ...cam, layers } }];
      // the names fade out over the first frames (no pop at the cut)
      const noNames = smooth(t / 0.35);
      if (noNames < 1) {
        out.push({ view: { ...cam, labels: false, layers }, alpha: noNames });
      } else {
        out[0].view.labels = false;
      }
      const plain = smooth((t - 0.1) / 0.6);
      if (plain > 0) {
        out.push({ view: { ...cam, labels: false }, alpha: plain });
      }
      if (on > 0) {
        out.push({ view: { ...cam, city: city.id, cityAnimMs }, alpha: on });
      }
      return out;
    },
    overlay(ctx, t) {
      cityPanel(ctx, W, H, panel, win(t, 1.3, CITY_T + 0.3, 0.3, 0.4), clamp01((t - 1.3) / 0.7),
          t - 0.8);
    },
  });
  return { panel };
}

// What the trailer's words say, read from the data at render time: number formats (Canadian
// dollars), short source labels and the facts every shot shares (the land's extent, the whole-map
// zoom, sources and cities by name).
export const money = (v) => {
  if (v >= 1e12) {
    return `$${(v / 1e12).toFixed(2)} trillion`;
  }
  if (v >= 1e9) {
    return `$${(v / 1e9).toFixed(1)} billion`;
  }
  return `$${(v / 1e6).toFixed(0)} million`;
};
export const moneyShort = (v) => (v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T`
  : v >= 1e9 ? `$${(v / 1e9).toFixed(0)}B` : `$${(v / 1e6).toFixed(0)}M`);
export const people = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} million`
  : `${Math.round(v / 1e3)}K`);
export const peopleShort = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M`
  : `${Math.round(v / 1e3)}K`);
export const int = (v) => Math.round(v).toLocaleString("en-CA");

export function oneIn(share) {
  if (!(share > 0)) {
    return "none";
  }
  if (share >= 0.3) {
    return `${Math.round(share * 10)} in 10`;
  }
  return `1 in ${Math.round(1 / share)}`;
}

export const stripParen = (s) => String(s || "").replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ")
  .trim();

// Short on-screen names for a few sources (the full titles are in sources.json and the app's
// Almanac).
const SHORT = { etopo: "NOAA ETOPO1", landcover_2020: "NRCan 2020 Land Cover" };
export const srcLabel = (s) => (!s ? "" : SHORT[s.id] || stripParen(s.title));

/** Everything the storyboard reads from the data, gathered once (so the words are checkable in one
 *  place). */
export function gatherFacts(stage, W, H) {
  const { data, w } = stage;
  const g = w.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < g.size; i++) {
    if (w.raw.owner[i] < 0) {
      continue;
    }
    const x = g.cx(i), y = g.cy(i);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const land = { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  // whole-map zoom: the land fills the 1280×720 css frame with a little margin
  const css = { w: W / stage.dpr, h: H / stage.dpr };
  const homeRpx = Math.min((css.w * 0.94) / (x1 - x0 + 2 * g.R),
      (css.h * 0.9) / (y1 - y0 + 2 * g.R))
    * g.R;
  const src = new Map(data.sources.map((s) => [s.id, s]));
  const city = (name) => {
    const c = data.cities.find((x) => x.name === name && x.metro);
    if (!c) {
      throw new Error(`trailer: no census metropolitan area named ${name}`);
    }
    return c;
  };
  return { land, homeRpx, src, city, css };
}

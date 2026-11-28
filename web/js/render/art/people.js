// Citizen figures: little strategy-game person icons for the City View's citizen rows
// (citizens.json), in one shared drawing language so canvas and HTML (SVG) look identical. All
// original art.
//
// Every figure is a list of shapes in a 24×24 box (ground line at y ≈ 23): {d: SVG path, fill:
// role|colour, stroke?: role|colour, w?: stroke width, ink?: true = gets the dark outline}. Roles
// resolve per figure and variant: skin, hair, cloth (the category colour), accent, light, dark,
// metal, gold.
//
//   CITIZEN_KINDS            every kind id with its label and category colour
//   citizenKind(keyOrIcon) → kind | null
//                            accepts citizens.json keys (executive, drove_alone, less_than_hs, …)
//                            and the suggested icon ids (c-executive, c-car, c-edu0, …)
//   drawCitizen(ctx, kind, x, y, size, opts)
//                            canvas, centred at (x, y), `size` user units tall; sprite-cached
//   citizenSVG(kind, opts) → "<svg …>"
//                            the same figure as an inline SVG string (for HTML)
//   opts: {variant = 0 (hair colour and a slight clothing shade, any integer: never the skin),
//          dim = false (greyed, for a figure that is "not there"), disk = null | colour (a round
//          backing), title = "" (SVG only: accessible name), shadow = true}
// Every figure has the same neutral, stylised skin tone (SKIN): the citizen rows describe
// occupations, ages, journeys, schooling, origin and birthplace, never race, so figures must not
// suggest one. Do not vary it by position in a row.
import { bucketPx, deviceScale, getSprite, drawSprite } from "./sprites.js";
import { WORK_KINDS } from "./people/work.js";
import { LIFE_KINDS } from "./people/life.js";
import { BACKGROUND_KINDS } from "./people/background.js";
import { INK, paintFigure, palette, resolve } from "./people/paint.js";

/** kind → {label, row, cloth, accent, shapes(variant)} */
export const CITIZEN_KINDS = {
  ...WORK_KINDS,
  ...LIFE_KINDS,
  ...BACKGROUND_KINDS,
};

// Data keys and suggested icon ids → kinds.
const ALIAS = {
  "c-executive": "executive", "c-engineer": "engineer", "c-scholar": "scholar",
      "c-healer": "healer", "c-service": "service",
  "c-clerk": "clerk", "c-farmer": "farmer", "c-builder": "builder", "c-maker": "maker",
  "c-child": "child", "c-young": "young", "c-midlife": "midlife", "c-elder": "elder",
  "c-car": "drove_alone", "c-carpool": "carpool", "c-transit": "transit", "c-walk": "walk",
      "c-bike": "other", "c-home": "home",
  "c-edu0": "less_than_hs", "c-edu1": "high_school", "c-trades": "trades",
      "c-college": "college", "c-edu3": "bachelors", "c-edu4": "graduate",
  "c-non-immigrant": "non_immigrant", "c-immigrant": "immigrant",
      "c-non-permanent": "non_permanent", "c-local": "born_in_province",
      "c-newcomer": "other_province", "c-abroad": "outside_canada",
  car: "drove_alone", bike: "other", artist: "scholar", worker: "maker", adult: "midlife",
      senior: "elder",
};

export function citizenKind(id) {
  if (id == null) {
    return null;
  }
  const k = String(id);
  if (CITIZEN_KINDS[k]) {
    return k;
  }
  return ALIAS[k] && CITIZEN_KINDS[ALIAS[k]] ? ALIAS[k] : null;
}

/**
 * Draw a citizen centred at (x, y), `size` user units tall (and wide). Unknown kinds draw nothing
 * and return false. Cached as a sprite per (kind, variant, dim, disk, size bucket), so a row of 20
 * figures costs 20 blits.
 */
export function drawCitizen(ctx, kind, x, y, size, opts = {}) {
  const k = citizenKind(kind);
  if (!k || !(size > 0)) {
    return false;
  }
  const { variant = 0, dim = false, disk = null, shadow = true } = opts;
  const def = CITIZEN_KINDS[k];
  const pal = palette(def, variant, dim);
  const unitsPerPx = size / 24; // user units per art unit
  const upx = bucketPx(deviceScale(ctx) * unitsPerPx, { min: 0.5, max: 24 });
  const key = `cit:${k}:${Math.abs(variant | 0) % 30}:${dim ? 1 : 0}:${disk || ""}`
    + `:${shadow ? 1 : 0}`;
  const spr = getSprite(key, upx, { x0: -0.6, y0: -0.6, x1: 24.6, y1: 24.6 },
      (g, u) => paintFigure(g, k, pal, dim, { disk, shadow, upx: u }));
  drawSprite(ctx, spr, x - size / 2, y - size / 2, unitsPerPx);
  return true;
}

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/**
 * The figure as an inline SVG string, `size` css px square. Same options as drawCitizen, plus title
 * / className.
 */
export function citizenSVG(kind, { size = 24, variant = 0, dim = false, disk = null, shadow = true,
    title = "", className = "" } = {}) {
  const k = citizenKind(kind);
  if (!k) {
    return "";
  }
  const def = CITIZEN_KINDS[k];
  const pal = palette(def, variant, dim);
  const a11y = title ? `role="img" aria-label="${escAttr(title)}"`
    : 'aria-hidden="true" focusable="false"';
  const parts = [];
  if (title) {
    parts.push(`<title>${escAttr(title)}</title>`);
  }
  if (disk) {
    parts.push(`<circle cx="12" cy="12.4" r="11.6" fill="${escAttr(disk)}"/>`);
  }
  if (shadow) {
    const a = dim ? 0.12 : 0.25;
    parts.push(`<ellipse cx="12" cy="23" rx="8" ry="1.1" fill="rgba(0,0,0,${a})"/>`);
  }
  for (const sh of def.shapes()) {
    const fill = resolve(sh.fill, pal, dim) || "none";
    const attrs = [`d="${sh.d}"`, `fill="${escAttr(fill)}"`, 'fill-rule="evenodd"'];
    if (sh.stroke) {
      attrs.push(`stroke="${escAttr(resolve(sh.stroke, pal, dim))}"`,
          `stroke-width="${sh.w || 1}"`);
    }
    parts.push(`<path ${attrs.join(" ")}/>`);
    if (sh.ink) {
      const ink = dim ? "rgba(60,60,60,.6)" : INK;
      parts.push(`<path d="${sh.d}" fill="none" stroke="${ink}"`
        + ` stroke-width="${size < 20 ? 1.3 : 1.05}"/>`);
    }
  }
  const cls = `citizen${className ? ` ${escAttr(className)}` : ""}`;
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="-0.6 -0.6 25.2 25.2"`
    + ` width="${size}" height="${size}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>`
    + `${parts.join("")}</svg>`;
}

/** Kinds of one citizens.json row, in display order (for galleries and legends). */
export const CITIZEN_ROWS = {
  workforce: ["executive", "engineer", "scholar", "healer", "service", "clerk", "farmer", "builder",
      "maker"],
  age: ["child", "young", "midlife", "elder"],
  commute: ["drove_alone", "carpool", "transit", "walk", "other", "home"],
  education: ["less_than_hs", "high_school", "trades", "college", "bachelors", "graduate"],
  origin: ["non_immigrant", "immigrant", "non_permanent"],
  birthplace: ["born_in_province", "other_province", "outside_canada"],
};

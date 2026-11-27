// City banners, drawn in screen space with greedy de-cluttering (selected city first, then the
// biggest cities win).
//
//   ┌────────────┬──────────────────────────┬───┐
//   │ 4.9M ▲    ›  ★ TORONTO        +9.0%   │ ⚙ │   upper tier (render/banner/plate.js)
//   └────────────┴──────────────────────────┴───┘
//          └─ food 12K · production 310K ─┘          lower tier: the yield row (banner/yields.js)
//                        ▾
// Upper tier: bevelled bronze frame, province-coloured cap with the population and a growth chevron
// (▲, ▲▲, ▼, ▼▼ or ◆ flat), the name in small caps, the most specialised industry as a medallion.
// The lower tier shows when zoomed in, for big cities only.
//
// De-cluttering: the selected and hovered cities go first, then cities by population, down to a
// population floor that falls with zoom and a count budget that scales with the screen area. A
// plate that would touch a placed one is dropped; the capital's first slides sideways. Only the
// biggest few cities in view (plus the selected and hovered ones) get the yield tier, and with it
// the city-type tab from state.cityBadges (filled by the City View extension). state.bannerFocus
// fades the rest.
//
// Each banner is painted once into an offscreen sprite (banner/sprites.js) and then blitted.
import { measure } from "./banner/measure.js";
import { placeBanner } from "./banner/place.js";
import { paintBanner } from "./banner/plate.js";
import { bannerSprite } from "./banner/sprites.js";
import { LAYOUTS, PAD } from "./banner/style.js";

export { specialty } from "./banner/specialty.js";

// yield tiers for at most this many cities in view (plus the selected and hovered ones)...
const TIER_MAX = 7;
const TIER_AREA = 250000; // ...and one per this many square px of screen: a laptop gets about five
const FOCUS_FADE = 0.35; // alpha of the other banners while state.bannerFocus is set

/**
 * Is `city` one of state.bannerFocus: true (the selected city), a city, an id, or an array / Set?
 */
function inFocus(focus, city, sel) {
  if (focus === true) return city === sel;
  if (focus instanceof Set) return focus.has(city) || focus.has(city.id);
  if (Array.isArray(focus)) {
    return focus.some((f) => f === city || f === city.id || (f && f.id === city.id));
  }
  if (typeof focus === "object") return focus === city || focus.id === city.id;
  return focus === city.id;
}

const badgeRGB = new Map(); // "#rrggbb" → [r, g, b]
/** The city's type badge from state.cityBadges, with its colour as rgb; null when it has none. */
function badgeFor(badges, city) {
  const b = badges.get?.(city.id);
  if (!b || !b.label) return null;
  let rgb = badgeRGB.get(b.color);
  if (!rgb) {
    const n = /^#[0-9a-f]{6}$/i.test(b.color || "") ? parseInt(b.color.slice(1), 16) : 0x6a7484;
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    badgeRGB.set(b.color, rgb);
  }
  return { label: b.label, color: b.color, rgb };
}

/** Population floor for a hex radius in screen px: national view the big metros, close all. */
function popFloor(Rpx) {
  return Rpx < 5 ? 2e6 : Rpx < 8 ? 7e5 : Rpx < 14 ? 2.5e5 : Rpx < 24 ? 1.5e5 : Rpx < 40 ? 1e5
    : Rpx < 70 ? 4e4 : 0;
}

/** Everything one drawBanners call shares: zoom, layout, budgets, the placed rects and counts. */
function bannerFrame(ctx, cam, w, state, yields, nation) {
  const Rpx = w.grid.R * cam.scale;
  const L = Rpx < 8 ? LAYOUTS.compact : LAYOUTS.full;
  // count budget: about 0.3 plates per plate-sized patch of screen (the plates themselves stay well
  // under that)
  const unit = L === LAYOUTS.compact ? 170 * 50 : 320 * 90;
  const t = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
  return {
    ctx, cam, w, yields, nation, Rpx, L, t,
    minPop: popFloor(Rpx), showYields: Rpx > 24,
    budget: Math.max(6, Math.round(((cam.w * cam.h) / unit) * 0.3)),
    tierMax: Math.max(3, Math.min(TIER_MAX, Math.round((cam.w * cam.h) / TIER_AREA))),
    scale: t ? Math.max(0.5, Math.round(Math.hypot(t.a, t.b) * 4) / 4) : 1,
    sel: state.selectedCity || null,
    hov: state.hoverCell >= 0 ? w.cityByCell?.get(state.hoverCell) ?? null : null,
    focus: state.bannerFocus || null,
    // Horizontal room for plates: the screen, or state.bannerBounds {x0, x1} (css px) beside an
    // open dock.
    bx0: state.bannerBounds?.x0 ?? 0, bx1: state.bannerBounds?.x1 ?? cam.w,
    // Map id → {label, color}: the city-type tab on tiered banners
    badges: state.cityBadges || null,
    placed: [], shown: 0, tiers: 0,
  };
}

/** Paint a placed banner (from its sprite) and return its hit rect. */
function paintPlaced(F, city, m, p, focused) {
  const { ctx, w, L, t, sel, hov, scale } = F;
  const { width, height, x, y, ptr, tab, tiered } = p;
  const col = w.provinceColor[w.raw.owner[city.cell]] || [190, 190, 190];
  const selected = sel === city;
  const dimmed = !selected && w.dim && w.dim[city.cell];
  const alpha = Math.min(focused || city === hov ? 1 : FOCUS_FADE, dimmed ? 0.5 : 1);
  const badge = tab ? p.badge0 : null;
  const flags = { selected, showYields: tiered, ptr, badge };
  const key = `${city.id}|${L.name}|${tiered ? 1 : 0}|${selected ? 1 : 0}|${scale}|${col.join(",")}`
    + `|${width}|${ptr ?? ""}|${badge ? `${badge.label}|${badge.color}` : ""}`;
  const sp = bannerSprite(key, m, L, col, width, height, scale, flags);
  if (alpha < 1) ctx.globalAlpha = alpha;
  if (sp) {
    let dx = x - PAD, dy = y - PAD - tab;
    if (t && t.b === 0 && t.c === 0 && t.a > 0 && t.d > 0) {
      dx = (Math.round(t.a * dx + t.e) - t.e) / t.a;
      dy = (Math.round(t.d * dy + t.f) - t.f) / t.d;
    }
    ctx.drawImage(sp.canvas, dx, dy, sp.cssW, sp.cssH);
  } else {
    ctx.save();
    paintBanner(ctx, x, y, width, m, L, col, flags);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return { x, y: y - tab, w: width, h: height + tab, city, specialty: m.spec?.key ?? null };
}

/**
 * Draw the banners and return the hit list: [{x, y, w, h, city, specialty}] in screen css px.
 * `nation` (nation.json) is optional; it falls back to state.nation. Without it there is no
 * specialty icon.
 *
 * State read: selectedCity (placed first whatever its size, gold frame, tiered when zoomed in),
 * hoverCell (that cell's city gets the yield tier when its banner is shown, at full opacity), and
 * bannerFocus (optional: true for the selected city, or a city / id / array / Set; while set, the
 * other banners fade to 35% and only focus cities get the yield tier, for the City View). A tiered
 * banner that would collide falls back to the one-line plate.
 * cityBadges (optional Map id → {label, color "#rrggbb"}): a tiered banner of such a city carries
 * its city-type tab above the plate (the hit rect includes it).
 * bannerBounds (optional {x0, x1} css px): plates of cities near or just past those edges (default:
 * the screen) are slid inside them, with the pointer still aimed at the city.
 */
export function drawBanners(ctx, cam, w, state, yields, nation = state.nation) {
  const F = bannerFrame(ctx, cam, w, state, yields, nation);
  const { grid } = w, { sel, hov, focus } = F, cities = state.cities;
  const hits = [];
  for (let k = sel ? -1 : 0; k < cities.length; k++) {
    const pinned = k < 0; // the selected city goes first, whatever its size
    const city = pinned ? sel : cities[k];
    if (!pinned) {
      if (city === sel) continue; // already placed
      // cities are sorted by population
      if (city.population < F.minPop || F.shown >= F.budget) break;
    }
    if (city.cell == null) continue;
    const [sx, sy] = cam.toScreen(grid.cx(city.cell), grid.cy(city.cell));
    if (sx < -200 || sy < -80 || sx > cam.w + 200 || sy > cam.h + 100) continue;
    const focused = focus == null || inFocus(focus, city, sel);
    const m = measure(ctx, city, yields, nation, F.L);
    // the yield tier: the selected and hovered cities, then the biggest few in view (or the focus
    // cities)
    const tierOk = pinned || city === hov || (focus != null ? focused : F.tiers < F.tierMax);
    const tiered = F.showYields && m.parts.length > 0 && tierOk;
    const badge0 = F.badges && F.showYields ? badgeFor(F.badges, city) : null;
    const p = placeBanner(F, city, sx, sy, m, tiered, badge0);
    if (!p) continue;
    p.badge0 = badge0;
    F.placed.push(p.rect);
    const onScreen = p.x + p.width > 0 && p.x < cam.w && p.y + p.height > 0 && p.y < cam.h;
    if (!pinned && onScreen) {
      F.shown++;
      if (p.tiered && city !== hov) F.tiers++;
    }
    hits.push(paintPlaced(F, city, m, p, focused));
  }
  return hits;
}

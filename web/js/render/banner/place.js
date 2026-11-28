// Banner placement: the plate's box beside the screen edges, and a free spot for it among the
// plates already placed (F.placed, see banners.js bannerFrame).
import { cityIsDot } from "../art/city.js";
import { LAYOUTS, POINTER, TAB_H } from "./style.js";

const GAP_X = 5, GAP_Y = 4; // collision margin on each side: placed plates stay 10px / 8px apart
const EDGE = 8; // plates of on-screen cities stay this far inside the screen edges

const hits = (list, r) => list.some((p) => r.x < p.x + p.w && p.x < r.x + r.w
  && r.y < p.y + p.h && p.y < r.y + r.h);

// Taken: a placed plate, or a place a bigger city's left-out banner tried (F.reserved), so a
// smaller city never stands where a bigger one was refused. A one-line try records itself in
// F.tried for that.
function blocked(F, r) {
  F.tried?.push(r);
  return hits(F.placed, r) || hits(F.reserved, r);
}

/** The plate's box for a city at screen (sx, sy), slid `shift` px sideways and `lift` px up. */
function plateBox(F, city, sx, sy, m, tiered, badge0, shift = 0, lift = 0) {
  const { L, Rpx, bx0, bx1 } = F;
  const width = Math.ceil(tiered ? Math.max(m.plateW, m.tierW + 12) : m.plateW);
  const height = L.h + (tiered ? L.yieldH - 2 : 0);
  let x = Math.round(sx - width / 2 + shift);
  // A city near the screen edge keeps its whole plate on screen; the pointer still aims at the
  // city.
  let ptr = shift ? Math.round(Math.max(9, Math.min(width - 9, sx - x))) : null;
  if (sx >= bx0 - 24 && sx <= bx1 + 24 && bx1 - bx0 > width + 16) {
    const cx = Math.max(bx0 + EDGE, Math.min(bx1 - EDGE - width, x));
    if (cx !== x) {
      x = cx;
      // at the plate's end when the city is just off screen
      ptr = Math.round(Math.max(9, Math.min(width - 9, sx - x)));
    }
  }
  // Full city tiles (towers, the capitol dome) stand taller than a dot: lift the plate clear.
  const y = Math.round(sy - Math.max(10, Rpx * (cityIsDot(city, Rpx) ? 0.55 : 0.75)) - height
    - lift);
  const tab = tiered && badge0 ? TAB_H : 0;
  const rect = {
    x: x - GAP_X, y: y - GAP_Y - tab, w: width + 2 * GAP_X, h: height + POINTER + 2 * GAP_Y + tab,
  };
  return { width, height, x, y, rect, ptr, tab, tiered, lift, sx, sy };
}

/**
 * A free place for the city's plate (dropping the yield tier if need be), or null. A city left
 * out reserves every one-line place it tried (F.reserved): cities come biggest first, so a
 * smaller city's plate can never take a place a bigger city was refused.
 */
export function placeBanner(F, city, sx, sy, m, tiered, badge0) {
  F.tried = null;
  let p = plateBox(F, city, sx, sy, m, tiered, badge0);
  if (p.tiered && blocked(F, p.rect)) {
    // no room for the yield row: try the one-line plate
    p = plateBox(F, city, sx, sy, m, false, badge0);
  }
  F.tried = [];
  // a blocked plate slides half its width either way, the pointer still on the city
  for (const f of blocked(F, p.rect) ? [-0.5, 0.5] : []) {
    if (blocked(F, p.rect)) {
      p = plateBox(F, city, sx, sy, m, p.tiered, badge0, f * p.width);
    }
  }
  const out = blocked(F, p.rect) ? lifted(F, city, sx, sy, m, badge0, p) : p;
  if (!out) {
    F.reserved.push(...F.tried);
  }
  F.tried = null;
  return out;
}

// Zoomed out (no yield rows yet): a plate with no room beside its city may rise up to
// nation.json banners.lifts plate rows, joined to the city by a leader line, so the crowded south
// (Toronto, Ottawa, Montréal) still reads.

const leaderStart = (p) => [p.x + (p.ptr ?? p.width / 2), p.y + p.height + POINTER];

/**
 * Does the leader of lifted plate p pass through a placed plate (sampled every 3 px)? A plate that
 * already covers the city itself does not count: the line ends under it either way.
 */
function crossesPlate(F, p) {
  const inside = (r, x, y) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  const others = F.placed.filter((r) => !inside(r, p.sx, p.sy));
  const [x0, y0] = leaderStart(p);
  const n = Math.ceil(Math.hypot(p.sx - x0, p.sy - y0) / 3);
  for (let i = 1; i < n; i++) {
    const x = x0 + ((p.sx - x0) * i) / n, y = y0 + ((p.sy - y0) * i) / n;
    if (others.some((r) => inside(r, x, y))) {
      return true;
    }
  }
  return false;
}

/** A free lifted place for a blocked plate (closer in, its leader crossing no plate), or null. */
function lifted(F, city, sx, sy, m, badge0, p) {
  if (F.showYields) {
    return null;
  }
  const row = p.rect.h;
  // national views keep every big city, even with its leader under another plate
  const compact = F.L === LAYOUTS.compact;
  for (let n = 1; n <= F.nation.banners.lifts; n++) {
    for (const f of [0, -0.5, 0.5]) {
      const q = plateBox(F, city, sx, sy, m, false, badge0, f * p.width, n * row);
      if (!blocked(F, q.rect) && (compact || !crossesPlate(F, q))) {
        return q;
      }
    }
  }
  return null;
}

/** The thin line from a lifted plate's pointer down to its city (drawn under every plate). */
export function leader(ctx, p) {
  ctx.save();
  ctx.strokeStyle = "rgba(236, 208, 138, 0.85)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(...leaderStart(p));
  ctx.lineTo(p.sx, p.sy);
  ctx.stroke();
  ctx.restore();
}

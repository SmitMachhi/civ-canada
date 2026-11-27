// Banner placement: the plate's box beside the screen edges, and a free spot for it among the
// plates already placed (F.placed, see banners.js bannerFrame).
import { isCapital } from "../../world.js";
import { cityIsDot } from "../art/city.js";
import { POINTER, TAB_H } from "./style.js";

const GAP_X = 5, GAP_Y = 4; // collision margin on each side: placed plates stay 10px / 8px apart
const EDGE = 8; // plates of on-screen cities stay this far inside the screen edges

function blocked(F, r) {
  return F.placed.some((p) => r.x < p.x + p.w && p.x < r.x + r.w && r.y < p.y + p.h
    && p.y < r.y + r.h);
}

/** The plate's box for a city at screen (sx, sy), slid `shift` px sideways. */
function plateBox(F, city, sx, sy, m, tiered, badge0, shift = 0) {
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
  const y = Math.round(sy - Math.max(10, Rpx * (cityIsDot(city, Rpx) ? 0.55 : 0.75)) - height);
  const tab = tiered && badge0 ? TAB_H : 0;
  const rect = {
    x: x - GAP_X, y: y - GAP_Y - tab, w: width + 2 * GAP_X, h: height + POINTER + 2 * GAP_Y + tab,
  };
  return { width, height, x, y, rect, ptr, tab, tiered };
}

/** A free place for the city's plate (dropping the yield tier if need be), or null. */
export function placeBanner(F, city, sx, sy, m, tiered, badge0) {
  let p = plateBox(F, city, sx, sy, m, tiered, badge0);
  if (blocked(F, p.rect) && p.tiered) {
    // no room for the yield row: try the one-line plate
    p = plateBox(F, city, sx, sy, m, false, badge0);
  }
  for (const f of isCapital(city) && blocked(F, p.rect) ? [-0.5, 0.5] : []) {
    if (blocked(F, p.rect)) p = plateBox(F, city, sx, sy, m, p.tiered, badge0, f * p.width);
  }
  return blocked(F, p.rect) ? null : p;
}

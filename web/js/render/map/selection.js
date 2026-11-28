// The per-frame overlay: the selected province (the rest dimmed, a glowing marching border), the
// hover outline and the selected city's ring. Drawn every frame on top of the cached map.
import { provinceIndex, provinceOutline } from "../../world.js";
import { hexPath } from "./tiles.js";

const reducedMotion = (() => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)");
  } catch {
    return { matches: false };
  }
})();

// The selected province's border pulses for a short while after it is selected, then rests on a
// still frame, so an idle map draws nothing. The pulse period is 2π·420 ms; the animation stops
// 1.5 periods in, where the pulse is back at 0.6 (the still / reduced-motion value), so the
// hand-off is seamless.
const SELECT_ANIM_MS = Math.round(420 * (3 * Math.PI - Math.asin(0.2))); // ≈ 3.87 s
let selAnim = { key: null, t0: 0 };

/** True while the overlay animates (the selected border); main's draw loop keeps drawing. */
export function isAnimating(state) {
  if (state?.selectedProvince == null || reducedMotion.matches) {
    return false;
  }
  // A selection the overlay has not drawn yet starts its animation on the next frame.
  return selAnim.key !== state.selectedProvince
    || performance.now() - selAnim.t0 < SELECT_ANIM_MS;
}

// ctx is in world transform. `now` (ms) drives the animation; it defaults to performance.now().
export function drawOverlay(ctx, cam, w, state, now = performance.now()) {
  const { grid } = w;
  const s = cam.scale;
  const key = state.selectedProvince, si = key != null ? provinceIndex(w, key) : -1;
  // now === 0 (share images) draws the still frame and leaves the live animation's clock alone.
  if (now && selAnim.key !== key) {
    selAnim = { key, t0: now };
  }
  const t = now && !reducedMotion.matches && si >= 0
    ? Math.min(SELECT_ANIM_MS, Math.max(0, now - selAnim.t0)) : -1;
  if (si >= 0) {
    drawSelectedProvince(ctx, cam, w, si, t);
  }
  if (state.selectedCity && state.selectedCity.cell != null) {
    const i = state.selectedCity.cell;
    hexPath(ctx, grid, i, 1.0);
    ctx.lineJoin = "round";
    ctx.strokeStyle = `rgba(255,214,110,.5)`;
    ctx.lineWidth = Math.max(5 / s, grid.R * 0.16);
    ctx.stroke();
    ctx.strokeStyle = "#ffe9a8";
    ctx.lineWidth = Math.max(2 / s, grid.R * 0.05);
    ctx.stroke();
  }
  if (state.hoverCell >= 0) {
    hexPath(ctx, grid, state.hoverCell);
    ctx.strokeStyle = "rgba(255,240,200,.9)";
    ctx.lineWidth = 2 / s;
    ctx.stroke();
  }
}

let dimPath = null, dimFor = -1, dimWorld = null;
// t: ms into the selection animation (it rests at SELECT_ANIM_MS), or -1 for the still frame.
function drawSelectedProvince(ctx, cam, w, si, t) {
  const s = cam.scale;
  const o = provinceOutline(w, si);
  // Everything outside the province, as one even-odd path: a big rectangle with the loops cut out.
  if (dimFor !== si || dimWorld !== w) {
    dimPath = new Path2D();
    dimPath.rect(-1e5, -1e5, 2e5 + w.raw.width, 2e5 + w.raw.height);
    dimPath.addPath(o.path);
    dimFor = si;
    dimWorld = w;
  }
  ctx.save();
  ctx.fillStyle = "rgba(6,10,18,.4)";
  ctx.fill(dimPath, "evenodd");
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const pulse = t >= 0 ? 0.5 + 0.5 * Math.sin(t / 420) : 0.6;
  // Glow: wide soft strokes under a crisp line.
  ctx.strokeStyle = `rgba(255,200,90,${0.12 + 0.1 * pulse})`;
  ctx.lineWidth = 11 / s;
  ctx.stroke(o.path);
  ctx.strokeStyle = `rgba(255,214,120,${0.28 + 0.14 * pulse})`;
  ctx.lineWidth = 5.5 / s;
  ctx.stroke(o.path);
  ctx.strokeStyle = "rgba(30,20,6,.85)";
  ctx.lineWidth = 3.2 / s;
  ctx.stroke(o.path);
  ctx.strokeStyle = "#ffe7a3";
  ctx.lineWidth = 2 / s;
  ctx.setLineDash([9 / s, 6 / s]);
  ctx.lineDashOffset = -((Math.max(0, t) / 1000) * 22) / s;
  ctx.stroke(o.path);
  ctx.restore();
}

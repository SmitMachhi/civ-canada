// Registered static layers (app.registerStaticLayer) inside drawStatic(): which are drawn at a
// zoom, the options they get, and the stepper that draws them at their z among the built-in steps.
import { lodFor } from "../art/lod.js";

/** Is a static layer drawn at this zoom? (its visible() and its minRpx / maxRpx range) */
export function layerActive(l, Rpx) {
  if (!l || typeof l.draw !== "function") {
    return false;
  }
  if (l.minRpx != null && Rpx < l.minRpx) {
    return false;
  }
  if (l.maxRpx != null && Rpx >= l.maxRpx) {
    return false;
  }
  try {
    return typeof l.visible !== "function" || l.visible() !== false;
  } catch (err) {
    layerError(l, "visible", err);
    return false;
  }
}

const failedLayers = new WeakSet();
/** Log a layer's first failure (per layer object) and carry on; the rest of the map still draws. */
export function layerError(l, what, err) {
  if (failedLayers.has(l)) {
    return;
  }
  failedLayers.add(l);
  const msg = `static layer "${l?.id}" ${what}() failed; it is skipped while it keeps failing`;
  console.error(msg, err);
}

// Options handed to a layer's draw() / warm(): the zoom, the visible cells and transform helpers.
export function layerOpts(ctx, vp, w, opts, extra) {
  const { s, dpr } = vp;
  const Rpx = w.grid.R * s;
  return {
    Rpx, s, dpr, lod: lodFor(Rpx),
    lens: opts.lens || null, selectedCity: opts.selectedCity || null,
    showResources: !!opts.showResources,
    snapshot: !!opts.snapshot, app: opts.app || null,
    // ctx back to world units (km, the default when draw() is called) or to screen css px
    world: () => ctx.setTransform(dpr * s, 0, 0, dpr * s, -vp.x0 * dpr * s, -vp.y0 * dpr * s),
    screen: () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0),
    toScreen: (x, y) => [(x - vp.x0) * s, (y - vp.y0) * s],
    ...extra,
  };
}

// Registered static layers, by z (stable): upTo(z) draws those below z, then restores the world
// transform.
export function layerStepper(ctx, vp, w, opts, { Rpx, cells, range, lap, worldT }) {
  const layers = (opts.layers || []).filter((l) => layerActive(l, Rpx))
    .sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  let nextLayer = 0;
  let lo = null;
  return (z) => {
    while (nextLayer < layers.length && (layers[nextLayer].z ?? 0) < z) {
      const l = layers[nextLayer++];
      lo ??= layerOpts(ctx, vp, w, opts, { cells, range: { ...range } });
      ctx.save();
      lo.world();
      try {
        l.draw(ctx, vp, w, lo);
      } catch (err) {
        layerError(l, "draw", err);
      }
      ctx.restore();
      lap(`layer:${l.id}`);
    }
    worldT();
  };
}

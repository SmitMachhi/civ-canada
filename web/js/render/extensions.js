// Registered overlays (app.registerOverlay), drawn on top of the cached map by main.js every frame
// after map.js drawOverlay (selection / hover). See render/overlays.js for the map highlight.
/**
 * Draw registered overlays ({id, z, space: "world"|"screen", draw(ctx, cam, app)}) whose z is in
 * [zMin, zMax). World overlays get the map transform (km), screen overlays css px (dpr applied).
 * A throwing overlay is logged once and skipped, so one broken extension cannot stop the map from
 * drawing.
 */
export function drawOverlays(ctx, cam, overlays, app, opts = {}) {
  const { dpr = 1, zMin = -Infinity, zMax = Infinity } = opts;
  const s = cam.scale;
  for (const o of overlays) {
    const z = o.z ?? 0;
    if (z < zMin || z >= zMax || o.hidden) {
      continue;
    }
    ctx.save();
    if (o.space === "screen") {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else {
      const ox = dpr * (cam.w / 2 - cam.x * s), oy = dpr * (cam.h / 2 - cam.y * s);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, ox, oy);
    }
    try {
      o.draw(ctx, cam, app);
    } catch (err) {
      if (!o._warned) {
        o._warned = true;
        console.error(`overlay "${o.id}" failed`, err);
      }
    }
    ctx.restore();
  }
}

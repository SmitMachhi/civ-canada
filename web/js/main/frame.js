// The draw loop: one frame blits the cached static map (re-rendering it when needed), then draws
// the overlay, highlights, extension overlays, banners and the minimap. Frames run only while
// something moves or animates.
import { drawOverlay, isAnimating, OCEAN_BG } from "../render/map.js";
import { drawBanners } from "../render/banners.js";
import { drawHighlight } from "../render/overlays.js";
import { drawOverlays } from "../render/extensions.js";
import { cacheKey, renderStatic, record } from "./mapCache.js";
import { scheduleWarm } from "./warm.js";
import { dockState, isMobile } from "./framing.js";

const SELECT_ANIM_MS = 33; // ~30 fps while a province's border highlight animates

// Which way the view ran off the cached span: -1 low side, 1 high side, 0 neither.
function edgeDir(lo, hi, cacheLo, cacheHi) {
  if (lo < cacheLo) {
    return -1;
  }
  if (hi > cacheHi) {
    return 1;
  }
  return 0;
}

// Re-render the cache when it misses the view, when the zoom has settled, or when a zoom-in gets
// too blurry. A pinch counts as moving: the scale changes every pointer event, and re-rendering
// each one would stall.
function refreshCache(c, moving) {
  const { cam, cache } = c;
  const v = cam.view();
  const cv = cache.vp;
  const sameKey = cv && cache.key === cacheKey(c);
  const covers = sameKey && v.x0 >= cv.x0 && v.y0 >= cv.y0 && v.x1 <= cv.x1 && v.y1 <= cv.y1;
  const ratio = cv ? cam.scale / cv.s : 1;
  const settling = moving || c.gestureZoom;
  if (!covers || (!settling && Math.abs(ratio - 1) > 1e-3) || ratio > 2) {
    // A pure pan (same layer, same zoom) that ran off an edge: lead the new cache that way.
    let pan = null;
    if (sameKey && cam.scale === cv.s && !c.gestureZoom) {
      pan = [edgeDir(v.x0, v.x1, cv.x0, cv.x1), edgeDir(v.y0, v.y1, cv.y0, cv.y1)];
    }
    renderStatic(c, pan);
    if (!settling) {
      scheduleWarm(c);
    }
  }
}

function draw(c, moving) {
  const { cam, ctx, dpr, w, state, overlays, app, nation } = c;
  const t0 = performance.now();
  refreshCache(c, moving);
  const vp = c.cache.vp;
  const k = cam.scale / vp.s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = OCEAN_BG;
  ctx.fillRect(0, 0, c.canvas.width, c.canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  const [dx, dy] = cam.toScreen(vp.x0, vp.y0);
  ctx.drawImage(c.cache.cv, dx, dy, vp.cssW * k, vp.cssH * k);

  const s = cam.scale;
  const ox = dpr * (cam.w / 2 - cam.x * s), oy = dpr * (cam.h / 2 - cam.y * s);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, ox, oy);
  drawOverlay(ctx, cam, w, state);
  if (state.highlight) {
    drawHighlight(ctx, cam, w, state, {
      resourceHits: c.cache.hits.resources, items: c.resources?.items, cityById: c.cityById,
    });
  }
  if (overlays.length) {
    drawOverlays(ctx, cam, overlays, app, { dpr, zMax: 100 });
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Plates of cities beside an open dock stay clear of it (desktop docks only; phones use a
  // bottom sheet).
  const d = isMobile() ? null : dockState(c);
  state.bannerBounds = d && d.open ? { x0: d.l, x1: cam.w - d.r } : null;
  c.hits = drawBanners(ctx, cam, w, state, nation.yields, nation);
  if (overlays.length) {
    drawOverlays(ctx, cam, overlays, app, { dpr, zMin: 100 });
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.minimap.draw();
  record(c.perf.frame, performance.now() - t0);
}

function frame(c, now) {
  const { cam } = c;
  c.queued = false;
  const dt = c.lastFrame ? (now - c.lastFrame) / 1000 : 1 / 60;
  const moving = cam.step(dt);
  draw(c, moving);
  c.lastFrame = moving ? now : 0;
  const camSig = `${cam.x},${cam.y},${cam.scale}`;
  if (camSig !== c.lastCamSig) {
    c.lastCamSig = camSig;
    emitCamera(c);
  }
  // The link follows a flight's destination (written right away), and otherwise the camera
  // itself, debounced so it catches up once a pan or zoom settles. Re-scheduling on every flight
  // frame would hold it back until landing.
  const f = cam.flight;
  const urlCamSig = f ? `f${f.x1},${f.y1},${f.s1}` : camSig;
  if (urlCamSig !== c.lastUrlCamSig) {
    c.lastUrlCamSig = urlCamSig;
    c.url.schedule();
  }
  if (moving) {
    requestDraw(c);
  } else if (isAnimating(c.state) && !document.hidden && !c.animTimer) {
    // Keep the selected province's border highlight animating, at a gentle frame rate.
    c.animTimer = setTimeout(() => {
      c.animTimer = 0;
      requestDraw(c);
    }, SELECT_ANIM_MS);
  }
}

export function requestDraw(c) {
  if (!c.queued) {
    c.queued = true;
    requestAnimationFrame((now) => frame(c, now));
  }
}

// "camera" events: at most every 100 ms while moving, plus once when the camera settles.
function emitCamera(c) {
  const { cam, cameraEmit: ce } = c;
  const now = performance.now();
  const fire = () => {
    ce.at = performance.now();
    ce.timer = 0;
    c.events.emit("camera", {
      x: cam.x, y: cam.y, scale: cam.scale, Rpx: c.w.grid.R * cam.scale, moving: cam.moving,
    });
  };
  if (now - ce.at >= 100) {
    clearTimeout(ce.timer);
    fire();
  } else if (!ce.timer) {
    ce.timer = setTimeout(fire, 100 - (now - ce.at));
  }
  if (!cam.moving) {
    clearTimeout(ce.timer);
    ce.timer = setTimeout(fire, 120); // trailing event with the settled view
  }
}

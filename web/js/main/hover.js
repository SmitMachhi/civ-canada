// What is under the pointer (banner, cell, resource icon, static-layer item), the hover tooltip and
// the "hover" event.
import { layerActive, layerError } from "../render/map.js";
import { showCellTooltip, showCityTooltip, showHtmlTooltip, hideTooltip } from "../ui/tooltip.js";

export const hitCity = (c, mx, my) => c.hits.find((h) => {
  return mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h;
})?.city;
export const cellAt = (c, mx, my) => c.w.grid.cellAt(...c.cam.toWorld(mx, my));

// The resource icon under a screen point (css px), from where the cached static layer placed them.
export function hitResource(c, mx, my) {
  const { cam, cache } = c;
  if (!c.state.showResources || !cache.vp) {
    return null;
  }
  const k = cam.scale / cache.vp.s; // the cache is blitted scaled while a zoom settles
  for (const p of cache.hits.resources) {
    const [sx, sy] = cam.toScreen(p.x, p.y);
    const r = p.r * k + 1;
    if ((mx - sx) ** 2 + (my - sy) ** 2 <= r * r) {
      return p.item;
    }
  }
  return null;
}

// The topmost registered static layer item under a screen point (css px): {layer, item} or null.
// Layers are asked from the highest z down, only when drawn at the current zoom, with the pointer
// in world km.
export function hitLayer(c, mx, my) {
  const { staticLayers } = c;
  if (!staticLayers.length) {
    return null;
  }
  const Rpx = c.w.grid.R * c.cam.scale;
  let xy = null;
  for (let k = staticLayers.length - 1; k >= 0; k--) {
    const l = staticLayers[k];
    if (typeof l.hit !== "function" || !layerActive(l, Rpx)) {
      continue;
    }
    xy ??= c.cam.toWorld(mx, my);
    let item = null;
    try {
      item = l.hit(xy[0], xy[1], Rpx);
    } catch (err) {
      layerError(l, "hit", err);
    }
    if (item != null) {
      return { layer: l, item };
    }
  }
  return null;
}

// x, y: screen css px of the pointer (null when it left the map); layer / item: a static layer's
// hit, or null.
export function emitHover(c, cell, city, resource, x = null, y = null, lh = null) {
  const layer = lh?.layer.id ?? null, item = lh?.item ?? null;
  const last = c.lastHover;
  if (cell === last.cell && city === last.city && resource === last.resource
    && layer === last.layer && item === last.item) {
    return;
  }
  c.lastHover = { cell, city, resource, x, y, layer, item };
  c.events.emit("hover", c.lastHover);
}

export function hover(c, mx, my) {
  const { state, w } = c;
  const city = hitCity(c, mx, my);
  const cell = cellAt(c, mx, my);
  if (cell !== state.hoverCell) {
    state.hoverCell = cell;
    c.requestDraw();
  }
  const lh = city ? null : hitLayer(c, mx, my);
  let tip = null;
  if (lh && typeof lh.layer.tooltip === "function") {
    try {
      tip = lh.layer.tooltip(lh.item);
    } catch (err) {
      layerError(lh.layer, "tooltip", err);
    }
  }
  if (city) {
    showCityTooltip(mx, my, city);
  } else if (tip != null && tip !== "") {
    showHtmlTooltip(mx, my, tip);
  } else if (cell >= 0) {
    showCellTooltip(mx, my, w, cell, state.lens, state.showResources);
  } else {
    hideTooltip();
  }
  if (c.events.has("hover")) {
    emitHover(c, cell, city || w.cityByCell.get(cell) || null, hitResource(c, mx, my), mx, my, lh);
  }
}

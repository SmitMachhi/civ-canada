// Pan and zoom input on the map canvas: drag, two-finger pinch, wheel, double click / tap, and a
// single click or tap that selects (after extensions and static layers had their say).
import { layerError } from "../render/map.js";
import { hideTooltip } from "../ui/tooltip.js";
import { isMobile, moved } from "./framing.js";
import { hover, emitHover, hitCity, cellAt, hitLayer, hitResource } from "./hover.js";
import { selectCity, selectProvince, clearSelection } from "./selection.js";

const DOUBLE_MS = 260;

function onPointerDown(c, e) {
  const { pointers, canvas, input } = c;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  c.cam.stop();
  if (pointers.size === 1) {
    input.drag = { moved: 0 };
  } else if (pointers.size === 2) {
    input.drag = { moved: 99 }; // a two-finger gesture is never a tap
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    input.pinch = { dist, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    hideTooltip();
  }
}

function onPointerMove(c, e) {
  const { pointers, cam, input } = c;
  const p = pointers.get(e.pointerId);
  if (!p) {
    if (e.pointerType === "mouse") {
      hover(c, e.clientX, e.clientY);
    }
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (input.pinch && pointers.size >= 2) {
    // Two pointers: zoom about their midpoint and pan with it.
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    if (input.pinch.dist > 0 && dist > 0) {
      cam.zoomAt(cx, cy, dist / input.pinch.dist);
    }
    c.gestureZoom = true;
    cam.panBy(cx - input.pinch.cx, cy - input.pinch.cy);
    input.pinch = { dist, cx, cy };
    moved(c);
    c.requestDraw();
    return;
  }
  if (input.drag) {
    input.drag.moved += Math.abs(dx) + Math.abs(dy);
    if (input.drag.moved > 4) {
      c.canvas.classList.add("dragging");
      cam.panBy(dx, dy);
      moved(c);
      c.requestDraw();
    }
  }
}

function onPointerUp(c, e) {
  const { pointers, input } = c;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) {
    input.pinch = null;
  }
  if (c.gestureZoom && pointers.size < 2) {
    c.gestureZoom = false;
    c.requestDraw(); // render the settled zoom
  }
  if (pointers.size > 0) {
    return;
  }
  c.canvas.classList.remove("dragging");
  const wasTap = input.drag && input.drag.moved <= 4;
  input.drag = null;
  if (!wasTap) {
    return;
  }
  const mx = e.clientX, my = e.clientY;
  const now = performance.now();
  const last = input.lastTap;
  if (last && now - last.t < DOUBLE_MS && Math.hypot(mx - last.x, my - last.y) < 12) {
    // Double click / double tap: zoom in, never select.
    clearTimeout(input.pendingTap);
    input.lastTap = null;
    c.cam.zoomBy(mx, my, 2);
    moved(c);
    c.requestDraw();
    return;
  }
  input.lastTap = { t: now, x: mx, y: my };
  onTap(c, e, mx, my);
  // A click changes what is on screen (a panel, a mode, a flight), so drop the tooltip until the
  // pointer moves again.
  hideTooltip();
}

// Resolve the target from the release position now; act once we know it was not a double click.
function onTap(c, e, mx, my) {
  const cell = cellAt(c, mx, my);
  const banner = hitCity(c, mx, my);
  const lh = banner ? null : hitLayer(c, mx, my); // a layer's site wins over the city tile only
  const city = banner || c.w.cityByCell.get(cell);
  const owner = cell >= 0 ? c.w.raw.owner[cell] : -1;
  const resource = hitResource(c, mx, my);
  clearTimeout(c.input.pendingTap);
  c.input.pendingTap = setTimeout(() => {
    // Extensions (e.g. a mode) may take the click: a "mapclick" handler returning true consumes it.
    const ev = {
      cell, city: city || null, resource, province: owner >= 0 ? owner : null, x: mx, y: my,
      pointerType: e.pointerType, layer: lh?.layer.id ?? null, item: lh?.item ?? null,
    };
    clickAt(c, ev, lh, city, owner);
  }, DOUBLE_MS);
}

// A static layer's click(item, ev) returning true consumes the click (e.g. opening its own card).
// It goes before the "mapclick" handlers, except while a mode (City View, advisors) is active: the
// mode owns clicks.
function clickAt(c, ev, lh, city, owner) {
  const { state, modes } = c;
  const layerClick = () => {
    if (!lh || typeof lh.layer.click !== "function") {
      return false;
    }
    try {
      return lh.layer.click(lh.item, ev) === true;
    } catch (err) {
      layerError(lh.layer, "click", err);
      return false;
    }
  };
  if (!modes.mode && layerClick()) {
    return;
  }
  if (c.events.emit("mapclick", ev)) {
    return;
  }
  if (modes.mode && layerClick()) {
    return;
  }
  if (city) {
    selectCity(c, city);
  } else if (owner >= 0) {
    // On phones the bottom sheet would hide the province, so bring it into the visible part.
    if (owner !== state.selectedProvince) {
      selectProvince(c, owner, { fly: isMobile() });
    }
  } else if (state.selectedCity || state.selectedProvince != null) {
    clearSelection(c);
  }
}

function onWheel(c, e) {
  e.preventDefault();
  let delta = e.deltaY;
  if (e.deltaMode === 1) {
    delta = e.deltaY * 30;
  } else if (e.deltaMode === 2) {
    delta = e.deltaY * 400;
  }
  c.cam.zoomBy(e.clientX, e.clientY, Math.exp(-Math.max(-300, Math.min(300, delta)) * 0.0022));
  moved(c);
  c.requestDraw();
}

export function installPointer(c) {
  const { canvas, pointers, input } = c;
  canvas.addEventListener("pointerdown", (e) => onPointerDown(c, e));
  canvas.addEventListener("pointermove", (e) => onPointerMove(c, e));
  canvas.addEventListener("pointerup", (e) => onPointerUp(c, e));
  canvas.addEventListener("pointercancel", (e) => {
    pointers.delete(e.pointerId);
    input.pinch = null;
    if (c.gestureZoom) {
      c.gestureZoom = false;
      c.requestDraw();
    }
    input.drag = null;
    canvas.classList.remove("dragging");
  });
  canvas.addEventListener("pointerleave", () => {
    if (pointers.size) {
      return;
    }
    c.state.hoverCell = -1;
    hideTooltip();
    c.requestDraw();
    if (c.events.has("hover")) {
      emitHover(c, -1, null, null);
    }
  });
  canvas.addEventListener("wheel", (e) => onWheel(c, e), { passive: false });
  canvas.addEventListener("dblclick", (e) => e.preventDefault()); // handled in pointerup
}

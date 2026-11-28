// City View map layer: the metro's glowing border (world space) and, in screen space, the per-hex
// "tile yields" (estimated residents + dominant land use), labels for the metro's resource sites
// and the district plaques (the metro's real districts from districts.json, at schematic positions:
// see model.js placeDistricts). The border sits under the banners; the marks draw over the faded
// neighbour banners but under the open city's own (see mapMarks.js). Share images get both
// (snapshot: true).
import { css } from "../../color.js";
import { edgePath, fillPath } from "./mapShapes.js";
import { landColors } from "./mapLabels.js";
import { drawMarks } from "./mapMarks.js";

const reduced = (() => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)");
  } catch {
    return { matches: false };
  }
})();

// The border glows and marches for a short while after a city opens, then rests on a still frame,
// so an idle map draws nothing. The pulse period is 2π·520 ms; the animation stops one period plus
// a little in, where the pulse is 0.6 again (the still / reduced-motion value).
const ANIM_MS = Math.round(520 * (2 * Math.PI + Math.asin(0.2))); // ≈ 3.37 s

function strokeBorder(ctx, s, col, pulse, t, edge) {
  // Glow: wide soft strokes in the province colour, then a crisp bronze-and-colour line.
  ctx.strokeStyle = css(col, 0.14 + 0.08 * pulse);
  ctx.lineWidth = 16 / s;
  ctx.stroke(edge);
  ctx.strokeStyle = css(col, 0.32 + 0.12 * pulse);
  ctx.lineWidth = 8 / s;
  ctx.stroke(edge);
  ctx.strokeStyle = "rgba(20,14,4,.9)";
  ctx.lineWidth = 4.2 / s;
  ctx.stroke(edge);
  ctx.strokeStyle = css(col, 1);
  ctx.lineWidth = 2.6 / s;
  ctx.stroke(edge);
  ctx.strokeStyle = "rgba(255,240,200,.75)";
  ctx.lineWidth = 0.9 / s;
  ctx.setLineDash([10 / s, 7 / s]);
  ctx.lineDashOffset = -((Math.max(0, t) / 1000) * 18) / s;
  ctx.stroke(edge);
  ctx.setLineDash([]);
}

// The focused hex (a resource row hovered in the city screen).
function focusHex(ctx, g, cell, s, pulse) {
  const x = g.cx(cell), y = g.cy(cell);
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const px = x + g.corners[k][0] * 0.92, py = y + g.corners[k][1] * 0.92;
    if (k) {
      ctx.lineTo(px, py);
    } else {
      ctx.moveTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(255,230,150,${0.12 + 0.1 * pulse})`;
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 2.5 / s;
  ctx.stroke();
}

// ms into the border animation (it rests at ANIM_MS), or -1 for the still frame.
const animTime = (L) => (reduced.matches ? -1
  : Math.min(ANIM_MS, Math.max(0, performance.now() - L.animT0)));

function drawBorder(ctx, cam, L) {
  const view = L.view;
  if (!view) {
    return;
  }
  const s = cam.scale;
  const col = view.model.provinceRGB;
  const t = animTime(L);
  const pulse = t >= 0 ? 0.5 + 0.5 * Math.sin(t / 520) : 0.6;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // A faint wash of the province colour lifts the metro off the dimmed map.
  ctx.fillStyle = css(col, 0.07);
  ctx.fill(view.fill);
  strokeBorder(ctx, s, col, pulse, t, view.edge);
  if (L.focusCell >= 0) {
    focusHex(ctx, L.app.w.grid, L.focusCell, s, pulse);
  }
}

function overlays(app, L, focusRect) {
  const banner = (ctx, cam) => (cam === app.cam ? focusRect(ctx, cam) : null);
  const marks = (ctx, cam, pass) => {
    if (!L.view) {
      return;
    }
    drawMarks(ctx, cam, pass, {
      app, model: L.view.model, focusCell: L.focusCell, banner, colors: L.colors,
    });
  };
  const live = (cam) => cam === app.cam;
  return [{
    id: "cityview-border", z: 6, space: "world", snapshot: true,
    draw(ctx, cam) { drawBorder(ctx, cam, L); },
  }, {
    id: "cityview-marks", z: 8, space: "screen", snapshot: true,
    draw(ctx, cam) { marks(ctx, cam, live(cam) ? "under" : "all"); },
  }, {
    id: "cityview-marks-over", z: 120, space: "screen",
    draw(ctx, cam) {
      if (live(cam)) {
        marks(ctx, cam, "over");
      }
    },
  }];
}

/**
 * createMapLayer(app, {focusRect}) registers the overlays; set(model) shows a city (null: none).
 * focusRect(ctx, cam) → the open city's banner rect on screen (css px) or null: the marks keep out
 * of its way. Returns {set, focus(cell), landColor(key), dispose(), animates()}.
 */
export function createMapLayer(app, { focusRect = () => null } = {}) {
  // view: {model, edge, fill} or null
  const L = { app, view: null, focusCell: -1, animT0: 0, colors: landColors(app) };
  const offs = overlays(app, L, focusRect).map((o) => app.registerOverlay(o));
  return {
    set(model) {
      if (!model) {
        L.view = null;
        return;
      }
      const g = app.w.grid;
      if (L.view?.model !== model) {
        L.animT0 = performance.now();
      }
      L.view = { model, edge: edgePath(g, model.mask), fill: fillPath(g, model.mask) };
    },
    focus(cell) {
      if (cell === L.focusCell) {
        return;
      }
      L.focusCell = cell ?? -1;
      app.requestDraw();
    },
    landColor: (key) => L.colors[key],
    dispose() { offs.forEach((f) => f()); },
    /** True while the border animation runs (it settles a few seconds after a city opens). */
    animates: () => !reduced.matches && !!L.view && performance.now() - L.animT0 < ANIM_MS,
  };
}

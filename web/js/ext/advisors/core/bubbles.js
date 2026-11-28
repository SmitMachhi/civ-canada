// Proportional circles on the map (a world-space overlay with hit testing), and the floating map
// tooltip for the dashboards' own marks.
//
// createBubbles(app, id, opts) → {set(items, opt), setHot(key), setSelected(Set), hit(sx, sy),
//   destroy}; items: [{key, x, y, value, color, hollow?}] (x, y in km).
// opts: {rMax = 22 (css px at the home zoom for vMax), vMax, minR = 2.5, z = 20, alpha = 0.55}.
// Radii are in screen px and grow gently with zoom, so circles stay readable at every scale.
import { fin } from "./util.js";
import { withAlpha } from "./color.js";

const HOVER_COLOR = "#fff3c4";

function drawItem(ctx, it, r, rpx, s, faded, alpha) {
  ctx.beginPath();
  ctx.arc(it.x, it.y, r, 0, Math.PI * 2);
  if (it.hollow) {
    ctx.strokeStyle = faded ? "rgba(20,14,6,.35)" : withAlpha(it.color, 0.95);
    ctx.lineWidth = 2 / s;
    ctx.stroke();
    return;
  }
  ctx.fillStyle = withAlpha(it.color, faded ? 0.12 : alpha);
  ctx.fill();
  ctx.strokeStyle = faded ? "rgba(20,14,6,.35)" : "rgba(20,14,6,.85)";
  ctx.lineWidth = 1.2 / s;
  ctx.stroke();
  if (faded || rpx <= 7) {
    return;
  }
  ctx.beginPath();
  ctx.arc(it.x, it.y, r - 1.6 / s, 0, Math.PI * 2);
  ctx.strokeStyle = withAlpha(it.color, 0.95);
  ctx.stroke();
}

function drawHot(ctx, it, r, s) {
  ctx.beginPath();
  ctx.arc(it.x, it.y, r + 3 / s, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(10,8,4,.9)";
  ctx.lineWidth = 4.5 / s;
  ctx.stroke();
  ctx.strokeStyle = HOVER_COLOR;
  ctx.lineWidth = 2.2 / s;
  ctx.stroke();
}

function zoomK(app) {
  const fs = app.cam.fitScale || app.cam.scale;
  return Math.max(0.75, Math.min(2.4, Math.sqrt(app.cam.scale / fs)));
}

function radius(b, it) {
  const t = fin(it.value) && it.value > 0 ? Math.sqrt(it.value / (b.o.vMax || 1)) : 0;
  return Math.max(b.o.minR, b.o.rMax * t) * zoomK(b.app);
}

function drawAll(b, ctx, cam) {
  const s = cam.scale, v = cam.view();
  for (const it of b.items) {
    const rpx = radius(b, it), r = rpx / s;
    if (it.x + r < v.x0 || it.x - r > v.x1 || it.y + r < v.y0 || it.y - r > v.y1) {
      continue;
    }
    ctx.lineWidth = 1.2 / s;
    drawItem(ctx, it, r, rpx, s, b.sel && !b.sel.has(it.key), b.o.alpha);
  }
  const h = b.hot != null ? b.items.find((x) => x.key === b.hot) : null;
  if (h) {
    drawHot(ctx, h, radius(b, h) / s, s);
  }
}

/** The item under a screen point (css px), smallest first. */
function hitAt(b, sx, sy) {
  const [x, y] = b.app.cam.toWorld(sx, sy);
  const s = b.app.cam.scale;
  let best = null, br = Infinity;
  for (const it of b.items) {
    const r = radius(b, it) / s + 2 / s;
    if (Math.hypot(it.x - x, it.y - y) <= r && r < br) {
      best = it;
      br = r;
    }
  }
  return best;
}

export function createBubbles(app, id, opts = {}) {
  const o = { rMax: 22, minR: 2.5, alpha: 0.55, ...opts };
  const b = { app, items: [], hot: null, sel: null, o };
  const draw = (ctx, cam) => drawAll(b, ctx, cam);
  const off = app.registerOverlay({ id, z: b.o.z ?? 20, space: "world", snapshot: true, draw });
  return {
    set(list, opt = {}) {
      b.items = [...list].sort((p, q) => (q.value || 0) - (p.value || 0)); // big ones underneath
      b.o = { ...b.o, ...opt };
      if (!b.o.vMax) {
        b.o.vMax = Math.max(1, ...b.items.map((x) => x.value || 0));
      }
      app.requestDraw();
    },
    setHot(key) {
      if (key === b.hot) {
        return;
      }
      b.hot = key;
      app.requestDraw();
    },
    setSelected(set) {
      b.sel = set && set.size ? set : null;
      app.requestDraw();
    },
    hit: (sx, sy) => hitAt(b, sx, sy),
    get items() {
      return b.items;
    },
    destroy() {
      off();
      b.items = [];
    },
  };
}

/** A floating tooltip on the map for the dashboards' own marks. */
export function createMapTip() {
  const tip = document.createElement("div");
  tip.className = "csl-maptip";
  tip.hidden = true;
  document.body.appendChild(tip);
  return {
    show(x, y, html) {
      tip.innerHTML = html;
      tip.hidden = false;
      document.body.classList.add("csl-tip-on");
      const r = tip.getBoundingClientRect();
      const left = Math.min(innerWidth - r.width - 8, x + 14);
      const top = y + 16 + r.height > innerHeight ? y - r.height - 12 : y + 16;
      tip.style.left = `${Math.max(8, left)}px`;
      tip.style.top = `${Math.max(44, top)}px`;
    },
    hide() {
      if (tip.hidden) {
        return;
      }
      tip.hidden = true;
      document.body.classList.remove("csl-tip-on");
    },
    destroy() {
      tip.remove();
      document.body.classList.remove("csl-tip-on");
    },
  };
}

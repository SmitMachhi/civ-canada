// Two-way linking between a dashboard and the map.
//
// createLinker(app): the dashboard's map highlight is a "base" (what the view is about: a filter,
// a brushed set) plus a transient "hover" (the bar / row / point under the pointer). The hover
// replaces the base while it lasts but keeps the base's dimming, so the map does not flash.
//   link.base(h, {frame})   link.hover(h)   link.fromMap(fn)   link.frame()   link.clear()
// A highlight is app.state.highlight: {cells?, cities?, provinces?, resources?, dimOthers?, color?,
// label?, noBeacon?} (render/overlays.js).
import { fin } from "./util.js";
import { frameBox, frameIfHidden } from "./frame.js";
import { drawBeacon } from "./beacon.js";

const HOVER_COLOR = "#fff3c4";
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// The beacon pulses for a couple of rounds after the hovered thing changes, then rests on the
// still frame, so an idle map draws nothing.
const PULSE_MS = 1400;
const STILL = 0.35;
const BEACON_MS = PULSE_MS * (2 + STILL);
const padBox = (b, k) => ({ x0: b.x0 - k, y0: b.y0 - k, x1: b.x1 + k, y1: b.y1 + k });

/** A highlight without cells: the box around its cities or resource sites. */
function pointBox(app, h) {
  const g = app.w.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => {
    if (!fin(x) || !fin(y)) {
      return;
    }
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  for (const id of h.cities || []) {
    const c = app.cityById?.get(id);
    if (c && c.cell != null) {
      add(g.cx(c.cell), g.cy(c.cell));
    }
  }
  const items = app.data?.resources?.items || [];
  for (const i of h.resources || []) {
    add(items[i]?.x, items[i]?.y);
  }
  return fin(x0) ? { x0, y0, x1, y1 } : null;
}

function createBeacon(app) {
  let beacon = null, pulse = STILL, ticking = false, t0 = 0;
  const tick = () => {
    if (!beacon) {
      ticking = false;
      return;
    }
    const t = performance.now() - t0;
    pulse = t >= BEACON_MS ? STILL : (t % PULSE_MS) / PULSE_MS;
    app.requestDraw();
    if (t >= BEACON_MS) {
      ticking = false;
    } else {
      requestAnimationFrame(tick);
    }
  };
  const restart = () => {
    t0 = performance.now();
    pulse = 0;
    if (!reduceMotion() && !ticking) {
      ticking = true;
      requestAnimationFrame(tick);
    }
  };
  return {
    set(target) {
      if (!target) {
        if (beacon) {
          beacon.off();
        }
        beacon = null;
        app.requestDraw();
        return;
      }
      if (!beacon) {
        const draw = (ctx) => drawBeacon(ctx, app, beacon?.target, reduceMotion() ? STILL : pulse);
        beacon = { off: app.registerOverlay({ id: "csl-beacon", z: 120, space: "screen", draw }) };
        restart();
      }
      beacon.target = target;
      app.requestDraw();
    },
    restart: () => beacon && restart(),
  };
}

function boundsOf(app, h, k) {
  const b = h ? app.highlightBounds?.(h) : null;
  return b ? padBox(b, app.w.grid.R * k) : null;
}

// The hover over the base: in the hover colour, and dimming the rest when the base does.
function composed(base, hov) {
  let h = hov ? { ...hov, color: hov.color || HOVER_COLOR } : base;
  if (hov && base?.dimOthers && hov.dimOthers == null) {
    h = { ...h, dimOthers: true };
  }
  return h;
}

// The beacon rings the hovered thing, unless it asks for none or the hover came from the map.
function aimBeacon(app, beacon, hov, hovQuiet, last) {
  const box = hov && !hov.noBeacon && !hovQuiet
    ? app.highlightBounds?.(last) || pointBox(app, hov) : null;
  beacon.set(box ? { box, label: hov.label || "" } : null);
}

function frameBase(app, base) {
  const b = boundsOf(app, base, 3);
  if (b) {
    frameBox(app, b, { pad: 36 });
  }
  return !!b;
}

export function createLinker(app) {
  const S = { base: null, hov: null, last: null, quiet: 0, hovQuiet: false };
  const beacon = createBeacon(app);
  const apply = () => {
    let h = composed(S.base, S.hov);
    S.last = h;
    app.setHighlight(h);
    aimBeacon(app, beacon, S.hov, S.hovQuiet, S.last);
  };
  return linkerMethods(app, beacon, S, apply);
}

function linkerMethods(app, beacon, S, apply) {
  return {
    base(h, opts = {}) {
      S.base = h || null;
      apply();
      if (opts.frame && S.base) {
        frameIfHidden(app, boundsOf(app, S.base, 2), 0.3, { pad: 36 });
      }
    },
    hover(h) {
      const changed = (h || null) !== S.hov;
      S.hov = h || null;
      S.hovQuiet = S.quiet > 0;
      apply();
      if (changed) {
        beacon.restart();
      }
    },
    /** Run fn with hovers that come from the map itself (no beacon: the pointer is there). */
    fromMap(fn) {
      S.quiet++;
      try {
        return fn();
      } finally {
        S.quiet--;
      }
    },
    /** Fly to the standing highlight (the "Frame on map" buttons). */
    frame() {
      return frameBase(app, S.base);
    },
    clear() {
      S.base = null;
      S.hov = null;
      if (S.last && app.state.highlight === S.last) {
        app.setHighlight(null);
      }
      S.last = null;
      beacon.set(null);
    },
  };
}

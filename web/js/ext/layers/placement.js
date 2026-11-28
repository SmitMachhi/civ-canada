// Where each map-art site stands: the hex it is drawn on (off city tiles, the hexes a banner covers
// and each other) and its slot inside that hex. Also the small geometry the model's motifs read.
import { blockedCells, chooseCell } from "./siteCells.js";

export function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s)) {
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  }
  return h >>> 0;
}

// Slots inside a hex, in hex radii from the centre: the centre (only when the hex has no city and
// no resource), then a ring, preferring the lower half (city banners stand above the city tile). In
// a city hex the ring sits further out (0.64 R) so sites flank the city tile rather than cover it.
const ring = (r) => [90, 30, 150, 330, 210, 270]
  .map((deg) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180), deg]);
const RING = ring(0.52), CITY_RING = ring(0.64);

// Preferred direction (deg, y down) toward the site's true position, or `def` when it sits at the
// centre.
export function towards(w, it, def) {
  const { grid } = w;
  if (!Number.isFinite(it.x) || !Number.isFinite(it.y)) {
    return def;
  }
  const dx = it.x - grid.cx(it.cell), dy = it.y - grid.cy(it.cell);
  if (Math.hypot(dx, dy) < 0.2 * grid.R) {
    return def;
  }
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

// A port leans toward open water: its true point if it is off the centre, else the first water
// neighbour.
export function waterAngle(w, p) {
  const a = towards(w, p, null);
  if (a != null) {
    return a;
  }
  for (let d = 0; d < 6; d++) {
    const j = w.grid.neighbour(p.cell, d);
    if (j >= 0 && w.water?.[j]) {
      return d * 60;
    }
  }
  return 90;
}

export function nearWater(w, cell) {
  if (w.water?.[cell]) {
    return true;
  }
  for (let d = 0; d < 6; d++) {
    const j = w.grid.neighbour(cell, d);
    if (j >= 0 && w.water?.[j]) {
      return true;
    }
  }
  return false;
}

const angDist = (a, b) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return Math.min(d, 360 - d);
};

// The free ring slot of hex `cell` whose direction is closest to where the site leans.
function ringSlot(grid, it, cell, t) {
  // lean toward the true point (for a moved site: toward the city it belongs to)
  const dy = grid.cy(it.cell) - grid.cy(cell), dx = grid.cx(it.cell) - grid.cx(cell);
  const pref = it.nudged ? (Math.atan2(dy, dx) * 180) / Math.PI : it.pref ?? 90;
  let best = -1, bestD = Infinity;
  RING.forEach(([, , deg], k) => {
    if (t.has(k)) {
      return;
    }
    const d = angDist(deg, pref) + k * 0.01;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  });
  return best >= 0 ? best : t.size % 6;
}

// The glyph scale of a site that shares its hex with others.
function sharedScale(n) {
  if (n >= 3) {
    return 0.6;
  }
  return n === 2 ? 0.74 : 1;
}

// The centre slot (-1) sits on the hex's middle; the others on the city ring or the plain ring.
function slotOffset(slot, isCity) {
  if (slot < 0) {
    return [0, 0];
  }
  return (isCity ? CITY_RING : RING)[slot];
}

/**
 * Assign each site a hex (off city tiles) and a slot in it (highest priority first). Ports keep
 * the hex infrastructure.json gives them (the builder's placement rule): they are never moved,
 * and the other sites keep off their hexes.
 */
export function place(m) {
  const { grid } = m.w;
  const R = grid.R;
  const fixed = new Set([...m.ports, ...m.landmarks]);
  const all = [...m.ports, ...m.landmarks,
    ...[...m.wonders, ...m.installations, ...m.airports].sort((a, b) => a.prio - b.prio)];
  const res = m.w.resources?.byCell;
  const blocked = blockedCells(m.w);
  for (const it of m.ports) {
    blocked.add(it.cell);
  }
  for (const it of m.landmarks) {
    blocked.add(it.cell);
  }
  const load = new Map(); // drawCell → sites so far
  for (const it of all) {
    it.drawCell = fixed.has(it) ? it.cell : chooseCell(m, it, blocked, load);
    it.nudged = it.drawCell !== it.cell;
    load.set(it.drawCell, (load.get(it.drawCell) || 0) + 1);
  }
  const taken = new Map(); // drawCell → Set(slot index; -1 = centre)
  for (const it of all) {
    const cell = it.drawCell;
    // sites sharing a hex are drawn smaller so each keeps its own slot
    const n = load.get(cell);
    const isCity = m.w.cityByCell.has(cell);
    it.k = Math.min(isCity ? 0.72 : 1, sharedScale(n));
    let t = taken.get(cell);
    if (!t) {
      taken.set(cell, (t = new Set()));
    }
    const centreFree = !isCity && !(res && res.get(cell)?.length) && !t.has(-1);
    let slot = -1;
    if (!centreFree) {
      slot = ringSlot(grid, it, cell, t);
    }
    t.add(slot);
    const [ox, oy] = slotOffset(slot, isCity);
    it.x = grid.cx(cell) + ox * R;
    it.y = grid.cy(cell) + oy * R;
    it.slot = slot;
  }
}


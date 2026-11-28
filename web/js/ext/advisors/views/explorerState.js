// Explorer: the viewer's setup (level, columns, axes and log scales per level) remembered in
// localStorage. A convenience: the page works the same without it (private mode, cleared data).
const KEY = "civcanada.explorer.v1";

export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s && typeof s === "object" ? s : {};
  } catch {
    return {};
  }
}

/** s: {level, axes: {level: {x, y, s, c, logx?, logy?}}, cols: {level: [key]}} */
export function saveState(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // private mode or storage full: nothing to remember
  }
}

/** A saved axis that was deliberately null stays null; anything else falls back. */
function keepNull(saved, fallback) {
  if (saved === null) {
    return null;
  }
  return fallback;
}

/** The saved axes of a level, kept only where the level still has those columns. */
export function savedAxes(saved, lv, defaults) {
  const s = saved?.[lv.id];
  if (!s || typeof s !== "object") {
    return { ...defaults };
  }
  const ok = (k, text) => k && lv.field(k) && (text || lv.field(k).format !== "text");
  return { x: ok(s.x) ? s.x : defaults.x, y: ok(s.y) ? s.y : defaults.y,
    s: ok(s.s) ? s.s : keepNull(s.s, defaults.s),
    c: ok(s.c, true) ? s.c : keepNull(s.c, defaults.c),
    ...(typeof s.logx === "boolean" ? { logx: s.logx } : {}),
    ...(typeof s.logy === "boolean" ? { logy: s.logy } : {}) };
}

/** The saved columns of a level that still exist, or null. */
export function savedCols(saved, lv) {
  const s = saved?.[lv.id];
  return Array.isArray(s) ? s.filter((k) => lv.field(k) && k !== "name") : null;
}

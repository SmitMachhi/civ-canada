// App modes: named, mutually exclusive app states owned by extensions (e.g. "city" for the City
// view).

function setMode(M, name, p = {}) {
  const { modes, app } = M;
  if (name != null && !modes.has(name)) {
    console.warn(`unknown mode "${name}"`);
    return false;
  }
  const prev = M.current;
  if (prev) {
    try {
      modes.get(prev)?.exit?.();
    } catch (err) {
      console.error(`mode "${prev}" exit() failed`, err);
    }
  }
  M.current = name ?? null;
  M.params = name ? p || {} : null;
  if (M.current) {
    try {
      modes.get(M.current).enter(M.params);
    } catch (err) {
      console.error(`mode "${M.current}" enter() failed`, err);
    }
  }
  app.emit("mode", { name: M.current, prev, params: M.params });
  // Write the link now rather than after the debounce, so a copied URL already names the new mode.
  (app.hash?.soon || app.hash?.update)?.();
  app.requestDraw?.();
  return true;
}

/** Esc handling for main.js: true if the active mode handled the key. */
function escape(M) {
  if (!M.current) {
    return false;
  }
  const def = M.modes.get(M.current);
  let keep = false;
  try {
    keep = def?.onEscape?.() === true;
  } catch (err) {
    console.error(`mode "${M.current}" onEscape() failed`, err);
  }
  if (!keep) {
    setMode(M, null);
  }
  return true;
}

/**
 * Modes:
 *   registerMode(name, {enter(params), exit(), onEscape?()}) → unregister
 *   setMode(name | null, params = {})   exits the active mode (exit()), enters the new one
 *                                       (enter(params)), emits "mode" {name, prev, params} and
 *                                       schedules a URL update.
 *   Esc: the active mode's onEscape() runs first; unless it returns true, the mode is left
 *   (setMode(null)).
 */
export function createModes(app) {
  const M = { app, modes: new Map(), current: null, params: null };
  function registerMode(name, def) {
    if (!name || !def || typeof def.enter !== "function") {
      throw new Error("registerMode(name, {enter, exit})");
    }
    M.modes.set(name, def);
    return () => {
      if (M.current === name) {
        setMode(M, null);
      }
      M.modes.delete(name);
    };
  }
  return {
    registerMode,
    setMode: (name, p) => setMode(M, name, p),
    escape: () => escape(M),
    get mode() { return M.current; },
    get modeParams() { return M.params; },
    hasMode: (name) => M.modes.has(name),
  };
}

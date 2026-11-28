// App events: app.on / app.off / app.emit.

/**
 * on(name, fn) → off function; off(name, fn); emit(name, payload) → true if a handler returned
 * true. Handlers run in registration order; the first one that returns true "consumes" the event
 * and stops the rest (used by "mapclick" and "escape"; other events ignore the return value but
 * stop the same way).
 */
export function createEmitter() {
  const handlers = new Map();
  const on = (name, fn) => {
    if (!handlers.has(name)) {
      handlers.set(name, []);
    }
    handlers.get(name).push(fn);
    return () => off(name, fn);
  };
  const off = (name, fn) => {
    const list = handlers.get(name);
    if (!list) {
      return;
    }
    const k = list.indexOf(fn);
    if (k >= 0) {
      list.splice(k, 1);
    }
  };
  const emit = (name, payload) => {
    const list = handlers.get(name);
    if (!list || !list.length) {
      return false;
    }
    for (const fn of [...list]) {
      try {
        if (fn(payload) === true) {
          return true;
        }
      } catch (err) {
        console.error(`app "${name}" handler failed`, err);
      }
    }
    return false;
  };
  const has = (name) => !!handlers.get(name)?.length;
  return { on, off, emit, has };
}

// Map layer toggles: switches for map layers in a "Map layers" menu in the lens dock, kept in the
// URL hash (layers=); the menu itself is app/mapTogglesMenu.js. T is the state
// createMapToggles makes.
import { close, ensureDom, isOn, render, setOn } from "./mapTogglesMenu.js";

// URL: layers=a,b (the ones on) while anything differs from its default; "none" = every toggle off.
const pending = (T) => (T.wanted
  ? [...T.wanted].filter((id) => id !== "none" && !T.toggles.has(id)) : []);
function hashGet(T) {
  const list = [...T.toggles.values()];
  const waiting = pending(T);
  if (!waiting.length && list.every((t) => isOn(t) === t.def)) {
    return T.wanted && !list.length ? [...T.wanted].join(",") : null;
  }
  const on = [...list.filter(isOn).map((t) => t.id), ...waiting];
  return on.length ? on.join(",") : "none";
}
const parse = (v) => new Set(String(v).split(",").map((s) => s.trim()).filter(Boolean));
function hashSet(T, v) {
  T.wanted = v == null ? null : parse(v);
  for (const t of T.toggles.values()) {
    setOn(t, T.wanted ? T.wanted.has(t.id) : t.def);
  }
  render(T);
  T.onChange?.();
}
// After a change in the menu the URL follows the switches (plus ids still waiting for their
// toggle).
function syncWanted(T) {
  if (T.wanted) {
    T.wanted = new Set([...[...T.toggles.values()].filter(isOn).map((t) => t.id), ...pending(T)]);
  }
}

/** Flip one toggle as the menu would: sync the URL's list, re-render, redraw, write the hash. */
function flip(T, t, on) {
  setOn(t, on);
  syncWanted(T);
  render(T);
  T.onChange?.();
  T.hash.update();
}

function add(T, { id, label, icon: ic = "", get, set, title = "", default: def } = {}) {
  if (!id || typeof get !== "function" || typeof set !== "function") {
    throw new Error("addMapToggle({id, label, icon, get, set})");
  }
  const t = { id: String(id), label: label || String(id), icon: ic, title, get, set, def: false };
  t.def = def === undefined ? isOn(t) : !!def;
  T.toggles.set(t.id, t);
  ensureDom(T, flip);
  if (T.wanted) {
    setOn(t, T.wanted.has(t.id));
    T.onChange?.();
  }
  render(T);
  return () => {
    if (T.toggles.get(t.id) !== t) {
      return;
    }
    T.toggles.delete(t.id);
    render(T);
    T.hash.update();
  };
}

/**
 * app.ui.addMapToggle({id, label, icon, get() → bool, set(on), title?, default?}) → remove function
 *   A switch for a map layer, listed in the "Map layers" menu next to the Resources toggle in the
 *   lens dock (one button that opens a small menu, so any number of layers fits on a phone).
 *   `icon` is an icons.js id or a short text / emoji. `set(on)` is yours: flip your layer's state
 *   (its visible()/sig() then change and the static map re-renders; main also calls
 *   app.requestDraw()). `default` is the state when the URL says nothing (defaults to get() at
 *   the time of adding).
 *   The URL hash key `layers` lists the toggles that are on (`#layers=roads,rail,military`;
 *   `layers=none` = all off) and is written only while some toggle differs from its default; a
 *   toggle added after the page loaded is set from the current hash right away. Calling it again
 *   with the same id replaces the toggle.
 * app.ui.setMapToggle(id, on) → bool       switch one from code, as the menu would (false if no
 *                                          such toggle)
 * app.ui.mapToggles() → [{id, label, on}]   for debugging and tests
 *
 * opts: {dock (the #lens-dock element), after (element to insert the button after), area
 *        (#lens-area), hash: {register, update, value}, onChange()}
 */
export function createMapToggles({ dock, after, area, hash, onChange }) {
  // toggles: id → {id, label, icon, title, get, set, def}. wanted: the ids the URL asked for (a
  // Set), or null when the URL has no layers= key. Ids of toggles that are not registered yet (an
  // extension still loading) stay in the hash until their toggle arrives.
  const T = {
    dock, after, area, hash, onChange, toggles: new Map(), btn: null, pop: null,
    restoreFocus: null, wanted: null,
  };
  hash.register("layers", { get: () => hashGet(T), set: (v) => hashSet(T, v) });
  return {
    add: (o) => add(T, o),
    /** Switch a toggle from code (e.g. an advisor's "show forts" button), exactly as the menu
     * would. false if unknown. */
    set(id, on) {
      const t = T.toggles.get(String(id));
      if (!t) {
        return false;
      }
      flip(T, t, !!on);
      return true;
    },
    list: () => [...T.toggles.values()].map((t) => ({ id: t.id, label: t.label, on: isOn(t) })),
    close: (restore) => close(T, restore),
    get isOpen() { return !!T.pop && !T.pop.hidden; },
    refresh: () => render(T),
  };
}

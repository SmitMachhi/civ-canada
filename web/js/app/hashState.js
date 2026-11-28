// The shareable URL hash: the core keys (lens, city, province, at; see app/urlstate.js) plus the
// keys extensions register with app.hash.register(key, {get, set}).
import { parseHash, formatHash } from "./urlstate.js";

const CORE_KEYS = new Set(["lens", "city", "province", "at"]);
const DEBOUNCE_MS = 350;

const params = (hash) => new URLSearchParams(String(hash || "").replace(/^#/, ""));

function readExtras(H) {
  const out = [];
  for (const [key, h] of H.extras) {
    let v = null;
    try {
      v = h.get();
    } catch (err) {
      console.error(`hash key "${key}" get() failed`, err);
    }
    if (v != null && v !== "") {
      out.push([key, String(v)]);
    }
  }
  return out;
}

function format(core, ex) {
  const base = formatHash(core);
  const tail = ex.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  if (!tail) {
    return base;
  }
  return base ? `${base}&${tail}` : `#${tail}`;
}

const sig = (core, ex) => `${core.lens || ""}|${core.city || ""}|${core.province || ""}|`
  + `${ex.map((e) => e.join("=")).join("&")}`;

function hashSig(H, hash) {
  const p = params(hash);
  const ex = [...H.extras.keys()].filter((k) => p.get(k)).map((k) => [k, p.get(k)]);
  return sig(parseHash(hash), ex);
}

function write(H, force = false) {
  H.timer = 0;
  if (H.applying) {
    return;
  }
  if (!force && H.opts.busy?.()) {
    return schedule(H); // wait for the camera to settle
  }
  const core = H.opts.read();
  // keys of the loaded link whose extension has not registered yet stay as they were
  const ex = [...readExtras(H), ...H.pending];
  const hash = format(core, ex);
  if (hash === location.hash || (!hash && !location.hash)) {
    H.lastWritten = location.hash;
    return;
  }
  const url = location.pathname + location.search + (hash || "");
  const s = sig(core, ex);
  try {
    if (s !== H.entrySig) {
      history.pushState(null, "", url);
    } else {
      history.replaceState(null, "", url);
    }
  } catch {
    /* some sandboxes forbid history writes: the app still works, the link just doesn't update */
  }
  H.entrySig = s;
  H.lastWritten = location.hash;
}

function schedule(H) {
  clearTimeout(H.timer);
  H.timer = setTimeout(() => write(H), DEBOUNCE_MS);
}

function setExtra(key, h, value) {
  try {
    h.set(value);
  } catch (err) {
    console.error(`hash key "${key}" set() failed`, err);
  }
}

function applyCurrent(H, initial = false) {
  const p = params(location.hash);
  if (!initial) {
    H.pending.clear(); // a new link: its keys are applied below or by register()
  }
  H.applying = true;
  try {
    H.opts.apply(parseHash(location.hash), { initial });
    for (const [key, h] of H.extras) {
      setExtra(key, h, p.get(key));
    }
  } finally {
    H.applying = false;
  }
  H.entrySig = hashSig(H, location.hash);
  H.lastWritten = location.hash;
}

function register(H, key, h) {
  if (CORE_KEYS.has(key)) {
    throw new Error(`hash key "${key}" is reserved`);
  }
  if (!h || typeof h.get !== "function" || typeof h.set !== "function") {
    throw new Error("hash.register needs {get, set}");
  }
  H.extras.set(key, h);
  const v = H.pending.get(key) ?? params(location.hash).get(key);
  H.pending.delete(key);
  if (v != null) {
    queueMicrotask(() => {
      if (H.extras.get(key) !== h) {
        return;
      }
      H.applying = true;
      try {
        setExtra(key, h, v);
      } finally {
        H.applying = false;
      }
      H.entrySig = hashSig(H, location.hash);
    });
  }
  return () => {
    if (H.extras.get(key) === h) {
      H.extras.delete(key);
    }
  };
}

/**
 * Shareable URL state:  #lens=density&city=535&at=x,y,zoom&<extension keys>
 * Lens, selection and extension-key changes push a history entry (so Back undoes them); camera
 * moves replace it.
 *
 * opts: {read() → {lens, city, province, at}, apply(core, {initial}), busy() → true while the
 * camera animates}
 * Returns {schedule(), soon(), flush(), applyCurrent(initial), register(key, {get, set}) →
 * unregister, value(key)}.
 *   get() → string | null   the key's current value (null = leave it out of the hash)
 *   set(value | null)       apply a value from the URL (on load, Back/Forward, a pasted link);
 *                           null = absent.
 *   A key registered after the page loaded gets set(value) once, right away (in a microtask), if
 *   the current hash has it.
 */
export function createHashState(opts) {
  const H = { opts, extras: new Map(), timer: 0, lastWritten: location.hash, applying: false };
  // extension keys of the loaded link, until their extension registers (it loads after the first
  // hash write may happen)
  H.pending = new Map([...params(location.hash)].filter(([k]) => !CORE_KEYS.has(k)));
  H.entrySig = hashSig(H, location.hash);
  const onNav = () => {
    if (location.hash === H.lastWritten) {
      return;
    }
    clearTimeout(H.timer);
    applyCurrent(H, false);
  };
  window.addEventListener("popstate", onNav);
  window.addEventListener("hashchange", onNav);
  return {
    schedule: () => schedule(H),
    /** Write on the next task (coalesces several changes made in one go, e.g. setMode(null) then
     * setMode(x)). */
    soon() {
      clearTimeout(H.timer);
      H.timer = setTimeout(() => write(H), 0);
    },
    applyCurrent: (initial) => applyCurrent(H, initial),
    register: (key, h) => register(H, key, h),
    flush() {
      clearTimeout(H.timer);
      write(H, true);
    },
    /** The key's value in the current location hash (string or null). */
    value: (key) => params(location.hash).get(key),
  };
}

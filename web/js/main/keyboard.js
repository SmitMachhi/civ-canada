// Keyboard: held arrows / WASD pan smoothly; +/- zoom with easing; / and Ctrl K search, ? help,
// L lenses, R resources; Esc closes the topmost thing. Also the window resize listeners.
import { moved } from "./framing.js";
import { resize } from "./home.js";
import { setLens } from "./lens.js";
import { clearSelection } from "./selection.js";

const PAN_SPEED = 750; // px per second
const PAN_KEYS = {
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1],
  ArrowDown: [0, 1], s: [0, 1],
};

function updatePan(c) {
  let x = 0, y = 0;
  for (const k of c.held) {
    x += PAN_KEYS[k][0];
    y += PAN_KEYS[k][1];
  }
  c.cam.pan.x = Math.sign(x) * PAN_SPEED;
  c.cam.pan.y = Math.sign(y) * PAN_SPEED;
  if (x || y) {
    moved(c);
    c.requestDraw();
  }
}

const typing = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"
  || t.tagName === "SELECT" || t.isContentEditable);
// Focus on a control (a button, the legend slider) should keep arrow keys for that control.
const ownsArrows = (t) => t && t !== document.body && (t.getAttribute?.("role") === "slider"
  || t.closest?.("#lens-picker, #share-pop, #yield-report"));

// Esc closes the topmost thing: help, search, share, a top-bar report, lens picker, Almanac, then
// the panel.
function escape(c) {
  if (c.help.isOpen) {
    return c.help.close();
  }
  if (c.search.isOpen) {
    return c.search.close();
  }
  if (c.share.isOpen) {
    return c.share.close();
  }
  if (c.reports.isOpen) {
    return c.reports.close();
  }
  if (c.dock.pickerOpen) {
    return c.dock.closePicker();
  }
  if (c.mapToggles.isOpen) {
    return c.mapToggles.close();
  }
  if (c.pedia.isOpen) {
    return c.pedia.close();
  }
  if (c.modes.escape()) {
    return; // the active mode (e.g. the City view) goes before the panels
  }
  if (c.events.emit("escape", {})) {
    return;
  }
  if (c.state.selectedCity || c.state.selectedProvince != null) {
    return clearSelection(c);
  }
}

function zoomKey(c, f) {
  c.cam.zoomBy(c.cam.w / 2, c.cam.h / 2, f);
  moved(c);
  c.requestDraw();
}

function onKeyDown(c, e) {
  if (e.defaultPrevented) {
    return;
  }
  const { help, pedia, search } = c;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ((e.metaKey || e.ctrlKey) && !e.altKey && k === "k") {
    e.preventDefault();
    if (!help.isOpen && !pedia.isOpen) {
      search.focus();
    }
    return;
  }
  if (k === "Escape") {
    escape(c);
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) {
    return;
  }
  if (k === "?") {
    e.preventDefault();
    help.toggle();
    return;
  }
  if (help.isOpen || pedia.isOpen) {
    return;
  }
  if (k === "/") {
    e.preventDefault();
    search.focus();
  } else if (PAN_KEYS[k] && !(k.startsWith("Arrow") && ownsArrows(e.target))) {
    e.preventDefault();
    c.held.add(k);
    updatePan(c);
  } else if (k === "+" || k === "=") {
    zoomKey(c, 1.5);
  } else if (k === "-" || k === "_") {
    zoomKey(c, 1 / 1.5);
  } else if (k === "l") {
    const all = [null, ...c.lensFile.lenses];
    const step = e.shiftKey ? -1 : 1;
    const at = all.indexOf(c.pendingLens === undefined ? c.state.lens : c.pendingLens);
    setLens(c, all[(at + step + all.length) % all.length]);
  } else if (k === "r" && c.w.resources) {
    c.resBtn?.click();
  }
}

export function installKeyboard(c) {
  window.addEventListener("keydown", (e) => onKeyDown(c, e));
  window.addEventListener("keyup", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (c.held.delete(k)) {
      updatePan(c);
    }
  });
  window.addEventListener("blur", () => {
    c.held.clear();
    updatePan(c);
  });
  window.addEventListener("resize", () => resize(c));
  document.addEventListener("visibilitychange", () => !document.hidden && resize(c));
}

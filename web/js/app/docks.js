// app.ui: docked dashboard containers beside the map, and extension buttons in the top bar.
import { icon } from "../ui/icon.js";
import { hasIcon } from "../icons.js";
import { esc } from "../format.js";

const isPhone = () => matchMedia("(max-width: 700px)").matches;

/** Measure both docks, publish their widths as CSS variables and report a change. */
function layout(U) {
  const { docks, widths, open } = U;
  let changed = false;
  for (const side of ["left", "right"]) {
    const el = docks[side];
    const isOpen = !!(el && !el.hidden);
    const wpx = isOpen && !isPhone() ? Math.round(el.getBoundingClientRect().width) : 0;
    // Phones report width 0 (docks are bottom sheets), so opening / closing counts as a change too.
    if (wpx !== widths[side] || isOpen !== open[side]) {
      changed = true;
    }
    widths[side] = wpx;
    open[side] = isOpen;
    document.body.style.setProperty(`--dock-${side}`, `${wpx}px`);
  }
  const anyOpen = !!(docks.left && !docks.left.hidden) || !!(docks.right && !docks.right.hidden);
  document.body.classList.toggle("dock-open", anyOpen);
  if (changed) {
    U.onLayout?.();
  }
}

function dock(U, side = "left", { width = 380, label = "" } = {}) {
  if (side !== "left" && side !== "right") {
    throw new Error('dock side must be "left" or "right"');
  }
  let el = U.docks[side];
  if (!el) {
    el = document.createElement("aside");
    el.className = `panel app-dock app-dock-${side}`;
    el.dataset.side = side;
    el.setAttribute("role", "region");
    document.body.appendChild(el);
    U.docks[side] = el;
    U.ro?.observe(el);
  }
  if (label) {
    el.setAttribute("aria-label", label);
  }
  el.style.setProperty("--dock-w", `${Math.max(200, Math.round(width))}px`);
  el.hidden = false;
  layout(U);
  return el;
}

function undock(U, side) {
  const el = U.docks[side];
  if (!el || el.hidden) {
    return;
  }
  el.hidden = true;
  el.innerHTML = "";
  layout(U);
}

/** The button's icon markup: a named icon, else the text as an emoji, else nothing. */
function buttonGlyph(ic) {
  if (!ic) {
    return "";
  }
  if (hasIcon(ic)) {
    return icon(ic, "•", { size: 15 });
  }
  return `<span class="emoji" aria-hidden="true">${esc(ic)}</span>`;
}

function addTopButton({ id, icon: ic, label = "", onClick, title = "" } = {}) {
  const host = document.querySelector("#topbar .tb-buttons");
  if (!host) {
    return null;
  }
  if (id) {
    document.getElementById(id)?.remove();
  }
  const b = document.createElement("button");
  if (id) {
    b.id = id;
  }
  b.type = "button";
  b.className = "btn btn-ext" + (label ? "" : " btn-icon");
  if (title) {
    b.title = title;
  }
  b.setAttribute("aria-label", title || label || id || "button");
  const glyph = buttonGlyph(ic);
  b.innerHTML = `${glyph}${label ? `<span class="lbl">${esc(label)}</span>` : ""}`;
  if (onClick) {
    b.addEventListener("click", (e) => onClick(e, b));
  }
  // Extension buttons go before the built-in ones (Share, Help, Almanac), in the order they were
  // added.
  const firstBuiltIn = host.querySelector("#btn-share") || host.firstChild;
  host.insertBefore(b, firstBuiltIn);
  document.body.classList.add("tb-ext");
  return b;
}

/**
 * app.ui:
 *   dock(side = "left" | "right", {width = 380, label}) → HTMLElement
 *     A docked dashboard container below the top bar (a bottom sheet on phones). One per side:
 *     calling it again returns the same element (re-shown, with the new width). While a dock is
 *     visible the map's usable area shrinks: app.visibleArea(), app.flyTo() and app.fitBounds()
 *     frame inside what is left, and the city panel, lens dock and minimap move aside. The element
 *     is empty; fill it yourself (it scrolls vertically).
 *     When a dock opens or closes and nothing is flying the camera, main.js re-frames: from the
 *     home view it fits the whole land into the remaining area (and returns home when the last
 *     dock closes); otherwise it keeps the point at the centre of the usable area centred. Call
 *     app.fitBounds()/app.flyTo() right after dock() to frame your own view instead.
 *   undock(side)            hide and empty that dock
 *   dockWidth(side) → px    its current width (0 when hidden)
 *   addTopButton({id, icon, label, onClick, title}) → HTMLButtonElement
 *     A top-bar button before Share / Help / Almanac. `icon` is an icons.js id (or a short text /
 *     emoji); the label hides on narrow screens like the other buttons'. Calling it again with the
 *     same id replaces it.
 *   toast(msg)              a short message under the top bar
 */
export function createUi(app, { toast, onLayout }) {
  const U = {
    onLayout, docks: { left: null, right: null }, widths: { left: 0, right: 0 },
    open: { left: false, right: false },
  };
  U.ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => layout(U)) : null;
  const relayout = () => layout(U);
  addEventListener("resize", relayout);
  return {
    dock: (side, o) => dock(U, side, o),
    undock: (side) => undock(U, side),
    dockWidth: (side) => U.widths[side] || 0,
    isDockOpen: (side) => !!(U.docks[side] && !U.docks[side].hidden),
    addTopButton,
    toast,
    _layout: relayout,
  };
}

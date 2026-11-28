// The "Map layers" menu: a button in the lens dock that opens a list of layer switches. T is the
// state app/mapToggles.js createMapToggles makes.
import { icon } from "../ui/icon.js";
import { hasIcon } from "../icons.js";
import { esc } from "../format.js";

export const isOn = (t) => {
  try {
    return !!t.get();
  } catch (err) {
    console.error(`map toggle "${t.id}" get() failed`, err);
    return false;
  }
};
export const setOn = (t, on) => {
  if (isOn(t) === !!on) {
    return;
  }
  try {
    t.set(!!on);
  } catch (err) {
    console.error(`map toggle "${t.id}" set() failed`, err);
  }
};
function glyph(ic, size) {
  if (!ic) {
    return "";
  }
  if (hasIcon(ic)) {
    return icon(ic, "•", { size });
  }
  return `<span class="emoji" aria-hidden="true">${esc(ic)}</span>`;
}

function makeButton(T) {
  const { dock, after } = T;
  const btn = document.createElement("button");
  btn.id = "btn-maplayers";
  btn.type = "button";
  btn.className = "lens-btn res-toggle map-layers-btn";
  btn.setAttribute("aria-haspopup", "true");
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "map-layers-pop");
  btn.title = "Map layers: roads, rail, airports and trade routes";
  dock.insertBefore(btn, after && after.parentNode === dock ? after.nextSibling : dock.firstChild);
  return btn;
}

function makeMenu(T) {
  const pop = document.createElement("div");
  pop.id = "map-layers-pop";
  pop.className = "panel map-layers-pop";
  pop.hidden = true;
  pop.setAttribute("role", "menu");
  pop.setAttribute("aria-label", "Map layers");
  (T.area || document.body).insertBefore(pop, (T.area || document.body).firstChild);
  return pop;
}

export function ensureDom(T, flip) {
  if (T.btn) {
    return;
  }
  const btn = (T.btn = makeButton(T));
  const pop = (T.pop = makeMenu(T));
  btn.onclick = () => (pop.hidden ? open(T) : close(T));
  pop.onclick = (e) => {
    const row = e.target.closest("[data-toggle]");
    if (!row) {
      return;
    }
    const t = T.toggles.get(row.dataset.toggle);
    if (!t) {
      return;
    }
    flip(T, t, !isOn(t));
  };
  pop.addEventListener("keydown", (e) => {
    const rows = [...pop.querySelectorAll("[data-toggle]")];
    const k = rows.indexOf(document.activeElement);
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && k >= 0) {
      e.preventDefault();
      rows[(k + step + rows.length) % rows.length].focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) {
      close(T, false);
    }
  });
}

function rowHtml(t) {
  const on = isOn(t);
  return `<button type="button" class="ml-row${on ? " on" : ""}" role="menuitemcheckbox" `
    + `aria-checked="${on}" data-toggle="${esc(t.id)}"
        ${t.title ? `title="${esc(t.title)}"` : ""}><span class="ml-ic">${glyph(t.icon, 16)}</span>`
    + `<span class="ml-lbl">${esc(t.label)}</span>
        <span class="ml-switch" aria-hidden="true"></span></button>`;
}

export function render(T) {
  const { btn, pop } = T;
  if (!btn) {
    return;
  }
  const list = [...T.toggles.values()];
  btn.hidden = !list.length;
  const nOn = list.filter(isOn).length;
  btn.classList.toggle("active", nOn > 0);
  btn.setAttribute("aria-label", `Map layers (${nOn} of ${list.length} on)`);
  btn.innerHTML = `${glyph("terrain", 15)}<span>Map</span>`
    + `${nOn ? `<b class="ml-count">${nOn}</b>` : ""}`;
  if (pop.hidden) {
    return;
  }
  pop.innerHTML = `<div class="ml-head">Map layers</div>` + list.map(rowHtml).join("");
}

function open(T) {
  if (!T.pop) {
    return;
  }
  T.restoreFocus = document.activeElement;
  T.pop.hidden = false;
  T.btn.setAttribute("aria-expanded", "true");
  render(T);
  T.pop.querySelector("[data-toggle]")?.focus();
}

export function close(T, restore = true) {
  const { pop, btn, restoreFocus } = T;
  if (!pop || pop.hidden) {
    return false;
  }
  pop.hidden = true;
  btn.setAttribute("aria-expanded", "false");
  if (restore) {
    (restoreFocus && document.contains(restoreFocus) ? restoreFocus : btn).focus();
  }
  return true;
}

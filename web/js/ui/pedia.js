// The Almanac: what every number means and exactly where it comes from. The pages are in
// pedia/basics.js and pedia/lists.js; this module is the dialog around them.
import { esc } from "../format.js";
import {
  aboutPage, yieldsPage, provincesPage, terrainPage, h2, ruleParas,
} from "./pedia/basics.js";
import { lensesPage, resourcesPage, sourcesPage } from "./pedia/lists.js";

const PAGES = {
  "About this map": aboutPage,
  Yields: yieldsPage,
  Provinces: provincesPage,
  Terrain: terrainPage,
  Lenses: lensesPage,
  Resources: resourcesPage,
  Sources: sourcesPage,
  "Iconic landmarks": landmarksPage,
};

// The landmark page needs the landmarks.json file; without it there is nothing to show.
function landmarksPage(data) {
  if (!data.landmarks) {
    return "";
  }
  return `${h2("w-landmark", "📍", "Iconic landmarks")}
      <p>${esc(data.landmarks.editorial)}</p>
      ${ruleParas(data.landmarks.rules)}`;
}

// The tabs to show; the landmark page needs its data file to appear.
const pages = (data) =>
  Object.keys(PAGES).filter((p) => p !== "Iconic landmarks" || !!data?.landmarks);

// Keep Tab inside the dialog.
function trapTab(modal, card) {
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") {
      return;
    }
    const focusable = "button, a[href], [tabindex]:not([tabindex='-1'])";
    const f = [...card.querySelectorAll(focusable)].filter((x) => x.offsetParent);
    if (!f.length) {
      return;
    }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

// Page `name` (or the first page) in the body, its tab marked current.
function showPage(data, nav, body, name) {
  if (!PAGES[name] || (name === "Iconic landmarks" && !data?.landmarks)) {
    name = "About this map";
  }
  body.innerHTML = PAGES[name](data);
  body.scrollTop = 0;
  nav.querySelectorAll("button").forEach((b) => {
    const on = b.dataset.page === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-current", on ? "page" : "false");
  });
}

// One tab per page; a click shows its page.
function fillNav(nav, show, data) {
  const buttons = pages(data).map((p) => `<button data-page="${esc(p)}">${esc(p)}</button>`);
  nav.innerHTML = `<div class="hd">Almanac</div>` + buttons.join("");
  nav.onclick = (e) => {
    const b = e.target.closest("button[data-page]");
    if (b) {
      show(b.dataset.page);
    }
  };
}

/**
 * The Almanac → {open(page, at?), close, isOpen}. `at` is the id of an element on the page to
 * scroll to (the lens picker's "Why ›"). A phone's nav is one scrolling row, so open() brings the
 * current page's tab out from under the close button.
 */
export function initPedia(data) {
  const modal = document.getElementById("pedia");
  const card = modal.querySelector(".modal-card");
  const nav = document.getElementById("pedia-nav");
  const body = document.getElementById("pedia-body");
  let restoreFocus = null;

  const show = (name) => showPage(data, nav, body, name);
  fillNav(nav, show, data);
  const close = () => {
    if (modal.hidden) {
      return;
    }
    modal.hidden = true;
    if (restoreFocus && document.contains(restoreFocus)) {
      restoreFocus.focus();
    }
    restoreFocus = null;
  };
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) {
      close();
    }
  };
  trapTab(modal, card);

  return {
    open(page = "About this map", at = null) {
      if (modal.hidden) {
        restoreFocus = document.activeElement;
      }
      show(page);
      modal.hidden = false;
      nav.querySelector("button.active")?.scrollIntoView?.({ block: "nearest", inline: "center" });
      if (at) {
        body.querySelector(`#${CSS.escape(at)}`)?.scrollIntoView({ block: "start" });
      }
      (nav.querySelector("button.active") || card.querySelector("[data-close]"))?.focus();
    },
    close,
    get isOpen() {
      return !modal.hidden;
    },
  };
}

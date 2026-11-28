// Keyboard & mouse cheat-sheet.
import { icon } from "../ui/icon.js";
import { authorLinks } from "./author.js";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD = isMac ? "⌘" : "Ctrl";

const ROWS = [
  ["Move", [
    [["Drag", "←↑→↓", "WASD"], "Pan the map"],
    [["Scroll", "+", "–"], "Zoom in and out"],
    [["Double-click"], "Zoom in on a spot"],
    [["Two fingers"], "Pinch to zoom, drag to pan (touch)"],
    [["Minimap"], "Click or drag to jump"],
  ]],
  ["Explore", [
    [["Click city"], "Open the city screen"],
    [["Click land"], "Open that province or territory"],
    [["/", `${MOD} K`], "Search cities and provinces"],
    [["L", "Shift L"], "Next / previous lens"],
    [["Legend"], "Hover or drag the scale to show only that range"],
    [["R"], "Show or hide resources"],
  ]],
  ["Panels", [
    [["?"], "This help"],
    [["Esc"], "Close help, search, Almanac, then the panel"],
  ]],
];

// `pipeline package` puts the source zip beside the site, so the link shows on the public site
// (as upstream links its source); under `pipeline serve` there is no zip and no link.
const SOURCE_ZIP = "civ-canada-source.zip";
const FOOT = `<p class="help-foot">Every number traces back to public data: open the ` +
  `<b>Almanac</b> for sources.
      The link in the address bar always reopens this exact view.
      Based on a project by Andrej Karpathy (MIT).
      <span data-source hidden>Source code: <a href="${SOURCE_ZIP}" download>${SOURCE_ZIP}</a>
      (MIT; run it with uv, see its README).</span></p>
  ${authorLinks()}`;

function showSourceLink(card) {
  fetch(SOURCE_ZIP, { method: "HEAD" }).then((r) => {
    card.querySelector("[data-source]").hidden = !r.ok;
  }, () => {});
}

const keyRow = ([keys, what]) => {
  const kbds = keys.map((k) => `<kbd>${k}</kbd>`).join("");
  return `
        <div class="help-row"><span class="keys">${kbds}</span><span>${what}</span></div>`;
};

// The card's close button, key table and footer.
function fillCard(card) {
  const closeIcon = icon("close", "✕", { size: 13 });
  card.innerHTML = `
    <button class="icon-btn help-close" data-close aria-label="Close help">${closeIcon}</button>
    <h2 id="help-title">${icon("help", "?", { size: 22 })}<span>Controls</span></h2>
    <div class="help-cols">${ROWS.map(([title, rows]) => `
      <section><h3>${title}</h3>${rows.map(keyRow).join("")}
      </section>`).join("")}</div>
    ${FOOT}`;
  showSourceLink(card);
}

export function initHelp() {
  const modal = document.getElementById("help");
  if (!modal) {
    return { open() {}, close() {}, get isOpen() { return false; } };
  }
  const card = modal.querySelector(".help-card");
  let restore = null;
  fillCard(card);

  const close = () => {
    if (modal.hidden) {
      return;
    }
    modal.hidden = true;
    if (restore && document.contains(restore)) {
      restore.focus();
    }
    restore = null;
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) {
      close();
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") {
      return;
    }
    e.preventDefault(); // focus cycles through the close button and the links shown
    const f = [...card.querySelectorAll(
      "[data-close], [data-source]:not([hidden]) a, [data-author] a")];
    const i = f.indexOf(document.activeElement);
    f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
  });

  return {
    open() {
      if (!modal.hidden) {
        return;
      }
      restore = document.activeElement;
      modal.hidden = false;
      card.querySelector("[data-close]").focus();
    },
    close,
    toggle() { modal.hidden ? this.open() : close(); },
    get isOpen() { return !modal.hidden; },
  };
}

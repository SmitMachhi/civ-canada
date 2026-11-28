// The "why" mark (ui/whyMark.js): one small ⓘ after a value whose reason today sits only in a
// hover title. Hover, keyboard focus or a tap shows the game tooltip with that reason, so it is
// readable without hover. Modelled on ui/estimate.js.
import { esc } from "../format.js";
import { hideTooltip, showTooltipAt } from "./tooltip.js";

let open = null; // the mark whose tooltip a tap opened, so a tap elsewhere closes it

function showFor(mark) {
  const r = mark.getBoundingClientRect();
  showTooltipAt(r.left - 8, r.bottom - 10, esc(mark.dataset.why || ""));
  open = mark;
}

/** Wire the tooltips once: hover (mouse), keyboard focus and a tap. */
export function initWhy() {
  document.addEventListener("pointerover", (e) => {
    const m = e.target.closest?.(".why");
    if (m && e.pointerType === "mouse") {
      showFor(m);
    }
  });
  document.addEventListener("pointerout", (e) => {
    if (e.target.closest?.(".why") && e.pointerType === "mouse") {
      hideTooltip();
    }
  });
  document.addEventListener("focusin", (e) => {
    if (e.target.classList?.contains("why")) {
      showFor(e.target);
    }
  });
  document.addEventListener("focusout", (e) => {
    if (e.target.classList?.contains("why")) {
      hideTooltip();
    }
  });
  // A tap (touch or pen) shows it; the click stops here so a row or button under it stays put.
  document.addEventListener("click", (e) => {
    const m = e.target.closest?.(".why");
    if (!m) {
      if (open) {
        hideTooltip();
      }
      open = null;
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    showFor(m);
  }, true);
}

/**
 * The mark after a value: text = the reason, "" for none, so whyMark(reason) is safe on any
 * value. Keep the element's own title as well; this only makes the reason readable without hover.
 */
export function whyMark(text, size = 12) {
  if (!text) {
    return "";
  }
  return `<span class="why" tabindex="0" role="button" data-why="${esc(text)}" `
    + `aria-label="${esc(text)}">ⓘ</span>`;
}

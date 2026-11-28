// The #city-panel host: fill and show it from a spec, hide it, and (phones) swipe the bottom
// sheet down to close it.
import { esc } from "../format.js";
import { icon } from "./icon.js";

const panelEl = () => document.getElementById("city-panel");

// The panel's spoken kind: City, Territory or Province.
function panelKindName(spec) {
  if (spec.kind === "city") {
    return "City";
  }
  return spec.territory ? "Territory" : "Province";
}

/**
 * Fill and show the panel. spec: {kind: "city"|"province", territory?, stripe, title, sub,
 * headExtra, sections: [{title, html, id?}], foot, onClose, onPedia, wire(panel)}
 */
export function showPanel(spec) {
  const panel = panelEl();
  panel.dataset.kind = spec.kind;
  const kind = panelKindName(spec);
  panel.setAttribute("aria-label", `${kind}: ${spec.title}`);
  const closeIcon = icon("close", "✕", { size: 13 });
  const sections = spec.sections.filter(Boolean)
    .map((s) => `<section class="cp-section"${s.id ? ` data-sec="${esc(s.id)}"` : ""}>`
      + `<h3>${s.title}</h3>${s.html}</section>`);
  panel.innerHTML = `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="cp-head">
      <div class="stripe" style="background:${spec.stripe}"></div>
      <button class="icon-btn cp-close" aria-label="Close panel (Esc)"
        title="Close (Esc)">${closeIcon}</button>
      <div class="cp-kind">${kind}</div>
      <h2 class="cp-name">${spec.titleHtml ?? esc(spec.title)}</h2>
      ${spec.sub ? `<div class="cp-full">${spec.sub}</div>` : ""}
      ${spec.headExtra || ""}
    </div>
    ${sections.join("")}
    <div class="cp-foot">${spec.foot || ""} <a href="#" data-pedia>Almanac ›</a></div>`;
  panel.hidden = false;
  panel.scrollTop = 0;
  panel.classList.remove("dragging-sheet");
  panel.style.transform = "";
  document.body.classList.add("panel-open");
  panel.querySelector(".cp-close").onclick = spec.onClose;
  panel.querySelector("[data-pedia]").onclick = (e) => {
    e.preventDefault();
    spec.onPedia?.();
  };
  spec.wire?.(panel);
}

export function hidePanel() {
  const panel = panelEl();
  panel.hidden = true;
  panel.innerHTML = "";
  delete panel.dataset.kind;
  document.body.classList.remove("panel-open");
}

// Bottom-sheet swipe-down to close (mobile). Installed once.
export function installSheetSwipe(onClose) {
  const panel = panelEl();
  let start = null;
  panel.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !matchMedia("(max-width: 700px)").matches) {
      return;
    }
    // Only from the grip/head, or anywhere while the sheet is scrolled to the top.
    const fromHead = e.target.closest(".sheet-grip, .cp-head");
    if (!fromHead && panel.scrollTop > 0) {
      return;
    }
    if (e.target.closest("button, a, input")) {
      return;
    }
    start = { y: e.clientY, id: e.pointerId, dy: 0, head: !!fromHead };
  });
  panel.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id) {
      return;
    }
    start.dy = Math.max(0, e.clientY - start.y);
    if (start.dy > 6 && (start.head || panel.scrollTop <= 0)) {
      panel.classList.add("dragging-sheet");
      panel.style.transform = `translateY(${start.dy}px)`;
    }
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) {
      return;
    }
    const dy = start.dy;
    start = null;
    panel.classList.remove("dragging-sheet");
    panel.style.transform = "";
    if (dy > 80) {
      onClose();
    }
  };
  panel.addEventListener("pointerup", end);
  panel.addEventListener("pointercancel", end);
}

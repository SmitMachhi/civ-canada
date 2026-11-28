// The advisors' dock: header (council button, one tab per advisor, close), a title per advisor
// and the council picker.
import { esc } from "./core/util.js";
import { closeSvg, el } from "./core/dom.js";
import { councilSvg, emblem } from "./core/emblems.js";
import { ADVISORS, byId, councilGroups } from "./registry.js";

// 460 px, narrower below 1200 px wide so the whole country still fits beside the dock.
const dockW = () => (innerWidth >= 1200 ? 460
  : Math.round(Math.min(460, Math.max(340, innerWidth * 0.38))));

const tab = (a) => `<button type="button" role="tab" data-adv="${a.id}" aria-selected="false"
  title="${esc(`${a.name}: ${a.role}`)}" style="--adv:${a.color}">${emblem(a, 30)}
  <span class="sr-only">${esc(a.name)}</span></button>`;

function headHtml() {
  return `<div class="csl-grip" aria-hidden="true"></div>
    <header class="csl-head">
      <button type="button" class="csl-council-btn" data-adv="council" title="All advisors">
        ${councilSvg(14)}<span>Council</span></button>
      <nav class="csl-tabs" role="tablist" aria-label="Advisors">${ADVISORS.map(tab).join("")}</nav>
      <button type="button" class="icon-btn csl-close" aria-label="Close the advisors (Esc)"
        title="Close (Esc)">${closeSvg(12)}</button>
    </header>
    <div class="csl-main" tabindex="-1"></div>`;
}

function onTabKeys(root, switchTo, e) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
    return;
  }
  const tabs = [...root.querySelectorAll(".csl-tabs [role=tab]")];
  let i = tabs.indexOf(document.activeElement);
  const n = tabs.length;
  if (e.key === "Home") {
    i = 0;
  } else if (e.key === "End") {
    i = n - 1;
  } else {
    i = (i + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
  }
  e.preventDefault();
  tabs[i].focus();
  switchTo(tabs[i].dataset.adv);
}

/** The dock's root (built once per opening). h = {switchTo, close, frame}. */
export function dockRoot(app, h) {
  const dock = app.ui.dock("left", { width: dockW(), label: "Advisors" });
  const have = dock.querySelector(".csl-root");
  if (have) {
    return { dock, root: have };
  }
  dock.innerHTML = "";
  dock.classList.add("csl-dock");
  const root = el("div", "csl-root", headHtml());
  dock.appendChild(root);
  root.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) {
      return;
    }
    if (t.classList.contains("csl-close")) {
      return h.close();
    }
    if (t.dataset.adv) {
      return h.switchTo(t.dataset.adv === "council" ? null : t.dataset.adv);
    }
    if (t.dataset.pedia) {
      return app.pedia?.open?.(t.dataset.pedia);
    }
    if (t.hasAttribute("data-frame")) {
      return h.frame();
    }
  });
  root.querySelector(".csl-tabs").addEventListener("keydown", (e) =>
    onTabKeys(root, h.switchTo, e));
  return { dock, root };
}

/** Mark the current advisor's tab ("council" for none). */
export function markTabs(root, adv) {
  const current = adv ? adv.id : "council";
  root.style.setProperty("--adv", adv?.color || "#c9a45c");
  const first = root.querySelector(".csl-tabs [role=tab]");
  root.querySelectorAll(".csl-tabs [role=tab]").forEach((b) => {
    const on = b.dataset.adv === current;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on || (!adv && b === first) ? 0 : -1;
  });
  root.querySelector(".csl-council-btn").setAttribute("aria-pressed", String(!adv));
}

export function titleHtml(adv) {
  return `<div class="csl-title" style="--adv:${adv.color}">${emblem(adv, 64)}
    <div class="csl-titles"><div class="csl-kind">${esc(adv.role)}</div>
    <h2>${esc(adv.name)}</h2><p>${esc(adv.blurb)}</p></div></div>`;
}

const card = (a) => `<button type="button" class="csl-card" data-adv="${a.id}"
  style="--adv:${a.color}">${emblem(a, 48)}<span class="t"><span class="r">${esc(a.role)}</span>
  <b>${esc(a.name)}</b><span class="d">${esc(a.blurb)}</span></span></button>`;

/** The council picker; its closing note names every publisher in sources.json. */
export function councilHtml(sources) {
  const seen = [...new Set((sources || []).map((s) => (s.publisher || "").trim())
    .filter(Boolean))];
  const publishers = seen.filter((p) => !seen.some((q) => q !== p && p.startsWith(q)));
  const groups = councilGroups().map((g) => `<h4 class="csl-council-h">${esc(g.label)}</h4>
    <div class="csl-council">${g.ids.map((id) => card(byId.get(id))).join("")}</div>`);
  return `<div class="csl-title council"><div class="csl-titles"><div class="csl-kind">Your
    council</div><h2>Advisors</h2><p>Each advisor opens a dashboard on one part of the country.
    Hover anything to see it on the map; hover the map to find it in the charts; click to drill
    in.</p></div></div>${groups.join("")}<p class="csl-note pad">Every figure is public data
    published by ${esc(publishers.join(", "))}, under the licences listed in the Almanac. Each
    dashboard lists its sources and caveats at the bottom.</p>`;
}

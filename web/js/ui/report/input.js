// Report dropdown input: the stat buttons, clicks inside the report, and keyboard focus (the report
// is a non-modal popover that follows its button in the tab order).
import { advisorApp } from "./html.js";
import { closeReport, openReport, renderBars, renderBoard } from "./popover.js";

const FOCUSABLE = "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), "
  + "textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const visible = (el) => el.getClientRects().length > 0 && !el.closest("[hidden]");

/** A click on a button inside the open report: tabs, modes, "Show all", or leaving to a target. */
function onReportClick(R, t) {
  const { opts } = R;
  if (t.classList.contains("yr-close")) {
    return closeReport(R);
  }
  if (t.dataset.tab) {
    R.tab = t.dataset.tab;
    return renderBoard(R);
  }
  if (t.dataset.mode) {
    R.mode = t.dataset.mode;
    return renderBoard(R);
  }
  if (t.hasAttribute("data-more")) {
    R.expanded = !R.expanded;
    renderBars(R);
    R.pop.querySelector("[data-more]")?.focus();
    return;
  }
  if (t.dataset.advisor) {
    const app = advisorApp();
    const industry = t.dataset.industry ? { industry: t.dataset.industry } : {};
    const params = { id: t.dataset.advisor, ...industry };
    closeReport(R, false);
    return app?.setMode("advisor", params);
  }
  if (t.dataset.lens) {
    const id = t.dataset.lens;
    closeReport(R);
    return opts.onLens?.(id);
  }
  if (t.dataset.kind === "province") {
    closeReport(R, false);
    return opts.onProvince?.(Number(t.dataset.ref));
  }
  if (t.dataset.kind === "city") {
    const city = R.cityById.get(t.dataset.ref);
    if (!city) {
      return closeReport(R);
    }
    closeReport(R, false);
    return opts.onCity?.(city);
  }
}

// Shift+Tab from the report's first control goes back to the button; Tab past its last control
// closes it and moves on to whatever follows the button.
function trapTab(R, e) {
  const { pop, current } = R;
  if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey || !current) {
    return;
  }
  const inside = [...pop.querySelectorAll(FOCUSABLE)].filter(visible);
  const first = inside[0], last = inside.at(-1);
  if (e.shiftKey && (e.target === pop || e.target === first)) {
    e.preventDefault();
    current.btn.focus();
  } else if (!e.shiftKey && (e.target === last || !inside.length)) {
    const all = [...document.querySelectorAll(FOCUSABLE)]
      .filter((el) => visible(el) && !pop.contains(el));
    const next = all[all.indexOf(current.btn) + 1];
    e.preventDefault();
    closeReport(R, !next);
    next?.focus();
  }
}

// Tabs: arrow keys move between them (WAI-ARIA tabs pattern).
function arrowTabs(R, e) {
  const t = e.target.closest?.("[role=tab]");
  if (!t || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
    return;
  }
  const tabs = [...R.pop.querySelectorAll("[role=tab]:not([disabled])")];
  let i = tabs.indexOf(t);
  if (i < 0 || tabs.length < 2) {
    return;
  }
  i = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1
    : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  e.preventDefault();
  R.tab = tabs[i].dataset.tab;
  renderBoard(R);
  tabs[i].focus();
}

export function wireReportInput(R) {
  const { bar, pop } = R;
  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-report]");
    if (!btn) {
      return;
    }
    if (R.current?.btn === btn) {
      closeReport(R);
    } else {
      openReport(R, btn.dataset.report, btn);
    }
  });
  pop.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t || !R.current) {
      return;
    }
    return onReportClick(R, t);
  });
  pop.addEventListener("keydown", (e) => trapTab(R, e));
  // From the button, Tab goes into the open report rather than to the next stat.
  bar.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    if (!R.current || e.target !== R.current.btn) {
      return;
    }
    const first = [...pop.querySelectorAll(FOCUSABLE)].find(visible);
    if (!first) {
      return;
    }
    e.preventDefault();
    first.focus();
  });
  // Focus moving anywhere else (search via "/" or Cmd+K, the share button, Tab elsewhere) closes
  // the report, so only one popover is ever open.
  document.addEventListener("focusin", (e) => {
    if (R.current && !pop.contains(e.target) && e.target !== R.current.btn) {
      closeReport(R, false);
    }
  });
  pop.addEventListener("keydown", (e) => arrowTabs(R, e));
  document.addEventListener("pointerdown", (e) => {
    if (R.current && !pop.contains(e.target) && !e.target.closest?.("[data-report]")) {
      closeReport(R, false);
    }
  });
}

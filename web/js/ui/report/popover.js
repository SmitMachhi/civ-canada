// The report dropdown itself: open, close, position under its stat button, and re-render the
// whole report, its leaderboard or its breakdown bars. R is the state initYieldReports makes.
import { barsHtml, boardHtml, reportHtml } from "./html.js";

const isMobile = () => matchMedia("(max-width: 700px)").matches;

export function position(R) {
  const { pop, current } = R;
  if (!current) {
    return;
  }
  const top = document.getElementById("topbar")?.getBoundingClientRect().bottom ?? 40;
  pop.style.top = Math.round(top) + (isMobile() ? 0 : 6) + "px";
  if (isMobile()) {
    pop.style.left = "";
    return;
  }
  const r = current.btn.getBoundingClientRect();
  const w = pop.offsetWidth || 440;
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 14));
  pop.style.left = Math.round(left) + "px";
}

// The ranking's hint, plus (on the Provinces tab) which ones are ranked.
function hintText(R, m) {
  const parts = [m?.hint || ""];
  if (R.tab === "provinces" && R.current.rep.boards.provincesNote) {
    parts.push(R.current.rep.boards.provincesNote);
  }
  return parts.filter(Boolean).join(" ");
}

function render(R) {
  const { rep } = R.current;
  const def = rep.def;
  const modes = rep.boards.modes;
  if (!modes.some((m) => m.id === R.mode)) {
    R.mode = modes[0]?.id || "abs";
  }
  const m = modes.find((x) => x.id === R.mode);
  const hasProvinces = modes.some((x) => x.provinces.length);
  const hasMetros = modes.some((x) => x.metros.length);
  if (R.tab === "provinces" && !hasProvinces && hasMetros) {
    R.tab = "metros";
  }
  R.pop.style.setProperty("--yc", def.color || "var(--gold-bright)");
  const v = {
    tab: R.tab, mode: R.mode, expanded: R.expanded, hasProvinces, hasMetros, m,
    hint: hintText(R, m),
  };
  R.pop.innerHTML = reportHtml(rep, v);
}

// Re-render the leaderboard only (keeps focus on the control that changed it).
export function renderBoard(R) {
  const { pop, tab, mode } = R;
  const m = R.current.rep.boards.modes.find((x) => x.id === mode);
  pop.querySelectorAll("[data-tab]").forEach((b) => {
    const on = b.dataset.tab === tab;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  pop.querySelectorAll("[data-mode]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  });
  const hint = pop.querySelector(".yr-hint");
  if (hint) {
    hint.textContent = hintText(R, m);
  }
  const board = pop.querySelector("#yr-board");
  if (board) {
    board.setAttribute("aria-labelledby", `yr-tab-${tab}`);
    board.innerHTML = boardHtml(m?.[tab]);
  }
}

/** Re-render the breakdown bars after "Show all" / "Show fewer". */
export function renderBars(R) {
  const bars = R.pop.querySelector(".yr-bars");
  if (bars) {
    bars.innerHTML = barsHtml(R.current.rep.breakdown, R.expanded);
  }
}

export function openReport(R, key, btn) {
  const rep = R.build(key);
  if (!rep) {
    return;
  }
  const { current, pop } = R;
  if (current && current.btn !== btn) {
    current.btn.setAttribute("aria-expanded", "false");
  }
  if (!current || current.key !== key) {
    R.expanded = false;
    R.mode = "abs"; // each report opens on its main ranking; the Provinces / CMAs tab is remembered
  }
  R.current = { key, btn, rep };
  for (const b of R.buttons()) {
    b.classList.toggle("open", b === btn);
  }
  btn.setAttribute("aria-expanded", "true");
  pop.setAttribute("aria-labelledby", "yr-title");
  render(R);
  pop.hidden = false;
  pop.scrollTop = 0;
  position(R);
  // Keep the anchor visible when the bar has scrolled (narrow screens).
  btn.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  pop.focus({ preventScroll: true });
}

export function closeReport(R, restoreFocus = true) {
  if (!R.current) {
    return;
  }
  const { btn } = R.current;
  btn.setAttribute("aria-expanded", "false");
  btn.classList.remove("open");
  R.current = null;
  R.pop.hidden = true;
  R.pop.innerHTML = "";
  if (restoreFocus && document.contains(btn)) {
    btn.focus();
  }
}

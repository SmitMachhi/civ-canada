// Top-bar reports: click a national stat (population, a yield, unemployment) for a Civ-style
// dropdown with its definition, what makes it up, and province / metro leaderboards.
//
// The data half (report/stats.js statDefs, report/build.js buildReport) reads nation.json,
// provinces.json, cities.json and lenses.json, no DOM, so it is easy to check from the console
// (`window.__app.reports`). report/html.js renders, report/popover.js opens, closes and
// re-renders the dropdown, and report/input.js handles clicks and keys.
import { buildReport } from "./report/build.js";
import { wireReportInput } from "./report/input.js";
import { closeReport, openReport, position } from "./report/popover.js";

export { buildReport } from "./report/build.js";
export {
  BIG_METRO_MIN, METRO_MIN, count3, fmtStat, signedPct, statDefs,
} from "./report/stats.js";

// build(key): the report for key, built once from the opts' data.
function cachedBuild(opts) {
  const data = {
    nation: opts.nation, provinces: opts.provinces, cities: opts.cities, lenses: opts.lenses,
    lensVintage: opts.lensVintage,
  };
  const cache = new Map();
  return (key) => {
    if (!cache.has(key)) {
      cache.set(key, buildReport(key, data));
    }
    return cache.get(key);
  };
}

/**
 * Wire the top-bar buttons (rendered by topbar.js with data-report="<key>") to the dropdown
 * #yield-report.
 * opts: {nation, provinces, cities, lenses (array), lensVintage, onProvince(index), onCity(city),
 * onLens(lensId)}
 */
export function initYieldReports(opts) {
  const bar = document.getElementById("yields");
  const pop = document.getElementById("yield-report");
  const none = {
    open() {}, close() {}, toggle() {}, get isOpen() { return false; }, build: () => null,
  };
  if (!bar || !pop) {
    return none;
  }
  const build = cachedBuild(opts);
  const R = {
    opts, bar, pop, build, current: null, // current: {key, btn, rep}
    cityById: new Map((opts.cities || []).map((c) => [String(c.id), c])),
    tab: opts.provinces?.length ? "provinces" : "metros", // remembered across reports
    mode: "abs", expanded: false,
    buttons: () => [...bar.querySelectorAll("[data-report]")],
  };
  wireReportInput(R);
  const reposition = () => position(R);
  window.addEventListener("resize", reposition);
  bar.addEventListener("scroll", reposition, { passive: true });
  document.getElementById("topbar")?.addEventListener("scroll", reposition, { passive: true });
  return {
    open(key) {
      const btn = R.buttons().find((b) => b.dataset.report === key);
      if (btn) {
        openReport(R, key, btn);
      }
    },
    close: (restoreFocus) => closeReport(R, restoreFocus),
    toggle(key) {
      if (R.current?.key === key) {
        closeReport(R);
      } else {
        this.open(key);
      }
    },
    build,
    get isOpen() { return !!R.current; },
    get key() { return R.current?.key ?? null; },
  };
}

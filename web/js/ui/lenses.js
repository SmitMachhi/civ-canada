// Lens dock: a quick row (Terrain + the 3 most recent lenses), a grouped lens picker
// (lens/picker.js), and a rich legend (lens/legend.js) with a histogram of hex values whose ramp
// can be hovered or dragged to highlight a band of values on the map (lens/band.js).
import { glyph } from "./icon.js";
import { setBand, showBand } from "./lens/band.js";
import { drawHist } from "./lens/histogram.js";
import { renderLegend } from "./lens/legend.js";
import {
  closePicker, loadRecent, openPicker, renderPicker, renderQuick, saveRecent, wirePicker,
} from "./lens/picker.js";

export { glyph };
export { formatLensTick, formatLensValue, lensValueAt } from "./lens/format.js";

const DEFAULT_RECENT = ["density", "income", "bachelors"];

// The saved recent lenses (or the defaults), topped up to 3 in file order.
function startRecent(lenses, byId) {
  let recent = (loadRecent() || DEFAULT_RECENT).filter((id) => byId.has(id));
  for (const l of lenses) {
    if (recent.length < 3 && !recent.includes(l.id)) {
      recent.push(l.id);
    }
  }
  return recent;
}

// The dock's shared state and its DOM hosts.
function dockState(opts, lensFile, lenses, w, byId, recent) {
  return {
    opts, lensFile, lenses, w, byId, sources: opts.sources || [],
    quick: document.getElementById("lens-quick"),
    moreBtn: document.getElementById("btn-lenses"),
    picker: document.getElementById("lens-picker"),
    legend: document.getElementById("legend"),
    active: null, band: null, recent: recent.slice(0, 3), restoreFocus: null,
    histCache: new Map(), legendExpanded: false, loading: null,
  };
}

/**
 * opts: {lenses (lenses.json), sources (sources.json list), w (prepared world), onPick(lens|null),
 * onBand(band|null), onPedia(at?) (opens the Almanac's Lenses page, at element id `at`)}
 */
export function initLensDock(opts) {
  const { lenses: lensFile, w } = opts;
  const lenses = lensFile?.lenses || [];
  const byId = new Map(lenses.map((l) => [l.id, l]));
  let recent = startRecent(lenses, byId);
  const D = dockState(opts, lensFile, lenses, w, byId, recent);
  wirePicker(D);
  window.addEventListener("resize", () => drawHist(D));

  return {
    // Called by main whenever the lens changes (band is reset by main at the same time).
    render(lens, b = null) {
      D.active = lens;
      D.band = b;
      renderQuick(D);
      if (!D.picker.hidden) {
        renderPicker(D);
      }
      renderLegend(D);
      showBand(D);
    },
    remember(id) {
      if (!byId.has(id) || D.recent.includes(id)) {
        return;
      }
      D.recent = [id, ...D.recent].slice(0, 3);
      saveRecent(D.recent);
      renderQuick(D);
    },
    // The lens whose values are loading (or null): its buttons show a busy cue.
    setLoading(lens) {
      D.loading = lens?.id ?? null;
      renderQuick(D);
      if (!D.picker.hidden) {
        renderPicker(D);
      }
    },
    openPicker: () => openPicker(D),
    closePicker: (restore) => closePicker(D, restore),
    clearBand() { setBand(D, null); },
    get pickerOpen() { return !D.picker.hidden; },
    get band() { return D.band; },
  };
}

// Every icon of icons.js as the map draws it, and the resource value pips.
import { ALIASES, ICON_IDS, drawIcon } from "../../js/icons.js";
import { DPR, dimColor, makeCanvas, perRowFor, section, text, tierBlock } from "./ui.js";

const MONO = "10.5px ui-monospace, Menlo, monospace";

export function renderIcons() {
  const ids = ICON_IDS.filter((id) => !(id in ALIASES)).sort();
  const sec = section("icons", `Icons (${ids.length})`,
      "Every icon in <code>icons.js</code> as drawn on the map by <code>drawIcon()</code>: "
      + "medallions at 14, 20 and 32 px, then the bare glyph at 32 px. Aliases are left out.");
  const cellW = 150, cellH = 64, perRow = perRowFor(cellW);
  const rows = Math.ceil(ids.length / perRow);
  const ctx = makeCanvas(sec, cellW * perRow + 10, rows * cellH + 10);
  ids.forEach((id, k) => {
    const x = (k % perRow) * cellW + 8, y = Math.floor(k / perRow) * cellH + 6;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    let cx = x + 10;
    for (const size of [14, 20, 32]) {
      drawIcon(ctx, id, cx, y + 22, size);
      cx += size + 8;
    }
    drawIcon(ctx, id, cx + 12, y + 22, 32, { medallion: false, color: "#f8f0d8" });
    text(ctx, id, x + cellW / 2 - 8, y + 50, { color: dimColor(), font: MONO });
  });
  renderPips(sec);
}

/** Resource medallions with the value-pip ring (map.js passes 1–5 pips by the site's size). */
function renderPips(sec) {
  const ids = ["r-nuclear", "r-wind", "r-solar", "r-coal_mine", "r-oil"]
    .filter((id) => ICON_IDS.includes(id));
  if (!ids.length) {
    return;
  }
  const cssW = (5 * 44 * ids.length) / 2 + 40, cssH = 6 + 40 * Math.ceil(ids.length / 2);
  const ctx = makeCanvas(tierBlock(sec, "value pips (1–5) at 24 px"), cssW, cssH);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ids.forEach((id, k) => {
    for (let p = 1; p <= 5; p++) {
      const x = 24 + ((k % 2) * 5 + p - 1) * 44, y = 24 + Math.floor(k / 2) * 40;
      drawIcon(ctx, id, x, y, 24, { pips: p });
    }
  });
}

// Citizen figures of render/art/people.js, by row: sizes, variants, dimmed, on a disk, and as SVG.
import {
  CITIZEN_KINDS, CITIZEN_ROWS, citizenSVG, drawCitizen,
} from "../../js/render/art/people.js";
import { DPR, NOTE, dimColor, makeCanvas, perRowFor, section, text, tierBlock } from "./ui.js";

const SIZES = [16, 24, 40, 64];

export function renderCitizens() {
  const sec = section("citizens", "Citizens",
      "<code>render/art/people.js</code>: every citizen kind of citizens.json, by row, drawn by "
      + "<code>drawCitizen()</code> on canvas at 16, 24, 40 and 64 px (one neutral skin tone for "
      + "every figure), then five variants (hair colour and a slight clothing shade only), greyed "
      + "(<code>dim</code>) and on a disk; the last line is the HTML version "
      + "(<code>citizenSVG()</code>) at 28 px.");
  for (const [row, kinds] of Object.entries(CITIZEN_ROWS)) {
    const block = tierBlock(sec, row);
    drawSizes(block, kinds);
    drawVariants(block, kinds);
    const html = document.createElement("div");
    html.className = "scroll";
    html.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px";
    html.innerHTML = kinds
      .map((kind) => citizenSVG(kind, { size: 28, title: CITIZEN_KINDS[kind].label })).join("");
    block.appendChild(html);
  }
}

function drawSizes(block, kinds) {
  const colW = 210, rowH = 86, perRow = perRowFor(colW);
  const rows = Math.ceil(kinds.length / perRow);
  const ctx = makeCanvas(block, colW * Math.min(perRow, kinds.length) + 10, rows * rowH + 6);
  kinds.forEach((kind, k) => {
    const x0 = (k % perRow) * colW + 8, y0 = Math.floor(k / perRow) * rowH + 4;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    let x = x0;
    for (const sz of SIZES) {
      drawCitizen(ctx, kind, x + sz / 2, y0 + 66 - sz / 2, sz);
      x += sz + 4;
    }
    const label = CITIZEN_KINDS[kind].label;
    text(ctx, label, x0, y0 + 76, { color: dimColor(), align: "left", font: NOTE });
  });
}

function drawVariants(block, kinds) {
  const ctx = makeCanvas(block, kinds.length * 7 * 30 + 20, 40);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  kinds.forEach((kind, k) => {
    const bx = 12 + k * 7 * 30;
    for (let v = 0; v < 5; v++) {
      drawCitizen(ctx, kind, bx + v * 26, 20, 26, { variant: v });
    }
    drawCitizen(ctx, kind, bx + 5 * 26 + 4, 20, 26, { variant: 1, dim: true });
    drawCitizen(ctx, kind, bx + 6 * 26 + 8, 20, 26, { variant: 2, disk: "#2c3a4a" });
  });
}

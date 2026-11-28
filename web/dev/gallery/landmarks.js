// Landmarks: every finished piece large and at map size, then every listed landmark still
// waiting for its art as a placeholder. City signatures are drawn on a city tile of their
// city's size; sites on their plinth (render/art/sites.js drawWonder, kind "iconic").
// The list is data/landmarks.json.
import { PROVINCE_PALETTE } from "../../js/color.js";
import { drawCityTile } from "../../js/render/art/city.js";
import { SIGNATURES } from "../../js/render/art/city/signature.js";
import { lodFor } from "../../js/render/art/lod.js";
import { LANDMARK_ART, drawWonder } from "../../js/render/art/sites.js";
import { SITE_RULES } from "../../js/ext/layers/model.js";
import {
  DPR, R, SMALL, dimColor, makeCanvas, perRowFor, plainHex, section, text, tierBlock, worldAt,
} from "./ui.js";

const GRASS = "rgb(150,170,92)";
const BIG = 96, MAP = 30; // hex radius (css px): close look, and a typical map zoom
const POP = { parliamentHill: 1488307, cnTower: 6202225, chateauFrontenac: 839311 };

async function loadList() {
  try {
    const r = await fetch("../data/landmarks.json");
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

export async function renderLandmarks() {
  const sec = section("landmarks", "Landmarks",
      "The owner's editorial list (<code>data/landmarks.json</code>): city signatures drawn on "
      + "their city's tile (<code>render/art/city/signature.js</code>) and landmark sites on a "
      + "red plinth (<code>render/art/sites/landmarks.js</code>), each large and at map size "
      + `(hex radius ${MAP} px). See <code>docs/LANDMARK_ART.md</code>.`);
  const doc = await loadList();
  const sigs = Object.keys(SIGNATURES).map((art) => ({ art, sig: true,
    name: doc?.signatures?.find((s) => s.art === art)?.name || art }));
  const sites = Object.keys(LANDMARK_ART).map((art) => ({ art, sig: false,
    name: nameOf(doc, art) || art }));
  const done = [...sigs, ...sites];
  drawRow(tierBlock(sec, "Finished", `${done.length} pieces`), done, BIG);
  drawRow(tierBlock(sec, "At map size", `hex radius ${MAP} px`), done, MAP);
  placeholders(sec, doc);
}

const nameOf = (doc, art) => doc?.sites?.find((s) => s.art === art)?.name
  || doc?.wonder_art?.find((s) => s.art === art)?.name;

function drawRow(host, list, Rpx) {
  const colW = Math.max(Math.sqrt(3) * Rpx + 30, 120), rowH = Rpx * 2.75 + 30;
  const ctx = makeCanvas(host, colW * list.length + 10, rowH);
  list.forEach((it, k) => {
    const px = colW * (k + 0.5), py = 18 + Rpx * 1.6;
    text(ctx, it.name, px, 9, { color: dimColor(), font: Rpx < 40 ? SMALL : undefined });
    const s = Rpx / R;
    worldAt(ctx, px, py, 0, 0, s);
    plainHex(ctx, s, GRASS, "rgba(0,0,0,.2)");
    worldAt(ctx, px, py, 0, 0, s);
    if (it.sig) {
      const city = { id: `g-${it.art}`, name: it.name, population: POP[it.art] || 2e6,
        signature: it.art };
      drawCityTile(ctx, city, 0, 0, R, { Rpx, s, lod: lodFor(Rpx),
        provinceColor: PROVINCE_PALETTE[k % PROVINCE_PALETTE.length], seed: 4000 + k * 37 });
    } else {
      const size = Rpx === MAP ? SITE_RULES.wonder.size(99, Rpx) / s : R * 1.9;
      drawWonder(ctx, "iconic", 0, 0, size, { motif: it.art });
    }
  });
}

/** Every listed landmark without art yet: a neutral grey plinth with its name. */
function placeholders(sec, doc) {
  if (!doc) {
    return;
  }
  const rows = [...(doc.signatures || []), ...(doc.sites || []), ...(doc.wonder_art || [])]
    .filter((r) => !SIGNATURES[r.art] && !LANDMARK_ART[r.art]);
  if (!rows.length) {
    return;
  }
  const colW = 150, rowH = 74, per = perRowFor(colW);
  const host = tierBlock(sec, "Waiting for art", `${rows.length} listed landmarks`);
  const ctx = makeCanvas(host, colW * Math.min(per, rows.length) + 10,
    rowH * Math.ceil(rows.length / per));
  rows.forEach((r, k) => {
    const px = colW * ((k % per) + 0.5), py = rowH * Math.floor(k / per) + 30;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.beginPath();
    ctx.ellipse(px, py, 26, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(150,150,150,.35)";
    ctx.fill();
    ctx.strokeStyle = "rgba(200,200,200,.6)";
    ctx.stroke();
    text(ctx, r.name, px, py + 24, { color: dimColor(), font: SMALL });
    text(ctx, r.art, px, py - 18, { color: dimColor(), font: SMALL });
  });
}

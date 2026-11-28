// City tiles by population class, plus the national capital (Parliament Hill).
import { PROVINCE_PALETTE } from "../../js/color.js";
import { cityClass, cityIsDot, cityTileVisible, drawCityTile } from "../../js/render/art/city.js";
import { lodFor } from "../../js/render/art/lod.js";
import {
  R, SMALL, TIERS, dimColor, makeCanvas, opts, plainHex, section, text, tierBlock, tierName,
  worldAt,
} from "./ui.js";

const GRASS = "rgb(150,170,92)";
const fmtPop = (p) => (p >= 1e6 ? `${p / 1e6}M` : `${p / 1e3}K`);

export function renderCities() {
  const sec = section("cities", "City tiles",
      "<code>render/art/city.js drawCityTile()</code> on a grassland hex, by population, plus the "
      + "national capital. At small zoom a city is a dot (<code>cityIsDot</code>) or hidden "
      + "(<code>cityTileVisible</code>).");
  // One population per size class (render/art/city.js cityClass), labelled with the class.
  const specs = [8e4, 2.5e5, 8e5, 3e6, 2e7].map((p, k) => ({
    id: `c${k}`, name: `${p}`, population: p, capital: false,
    label: `${cityClass(p).id} · ${fmtPop(p)}`,
  }));
  specs.push({
    id: "cap", name: "Capital", population: 1.5e6, capital: true, signature: "parliamentHill",
    label: "Parliament · 1.5M",
  });
  for (const Rpx of TIERS) {
    drawTier(sec, specs, Rpx);
  }
}

function drawTier(sec, specs, Rpx) {
  const s = Rpx / R;
  const colW = Math.max(Math.sqrt(3) * Rpx + 40, 110), rowH = Math.max(2 * Rpx + 34, 60);
  const ctx = makeCanvas(tierBlock(sec, tierName(Rpx)), colW * specs.length + 10, rowH + 26);
  specs.forEach((city, k) => {
    const px = colW * (k + 0.5), py = 22 + rowH / 2;
    text(ctx, city.label, px, 10, { color: dimColor() });
    worldAt(ctx, px, py, 0, 0, s);
    plainHex(ctx, s, GRASS, opts.outline ? "rgba(255,240,200,.5)" : "rgba(0,0,0,.2)");
    if (!cityTileVisible(city, Rpx)) {
      text(ctx, "hidden", px, py, { color: "rgba(30,20,10,.7)" });
      return;
    }
    worldAt(ctx, px, py, 0, 0, s);
    const provinceColor = PROVINCE_PALETTE[k % PROVINCE_PALETTE.length];
    drawCityTile(ctx, city, 0, 0, R,
      { Rpx, s, lod: lodFor(Rpx), provinceColor, seed: 1000 + k * 37 });
    if (opts.lodLabels) {
      const label = cityIsDot(city, Rpx) ? "dot" : "tile";
      text(ctx, label, px, py + rowH / 2 - 2, { color: dimColor(), font: SMALL });
    }
  });
}

// City banners with real cities from data/cities.json.
import { PROVINCE_PALETTE } from "../../js/color.js";
import { drawBanners } from "../../js/render/banners.js";
import { DPR, NOTE, dimColor, makeCanvas, perRowFor, section, text, tierBlock } from "./ui.js";

const TIER_TITLE = {
  6: "national view (R 6px, compact plates)", 16: "zoomed out (R 16px)",
  30: "zoomed in (R 30px)",
};

export async function renderBanners() {
  const sec = section("banners", "City banners",
      "<code>render/banners.js drawBanners()</code> with real cities: short and long names, with "
      + "and without a growth figure, the capital and a selected city; first as seen zoomed out "
      + "(name plate), then zoomed in (with the yield strip).");
  let cities, nation;
  try {
    [cities, nation] = await Promise.all(["cities", "nation"].map(loadJson));
  } catch (err) {
    const msg = `Could not load the data for the banners (${err.message}).`;
    sec.insertAdjacentHTML("beforeend", `<p class="err">${msg}</p>`);
    return;
  }
  const pick = pickCities(cities);
  for (const Rpx of [6, 16, 30]) {
    drawTier(sec, pick, nation, Rpx);
  }
}

async function loadJson(name) {
  const r = await fetch(`../data/${name}.json`);
  if (!r.ok) {
    throw new Error(`data/${name}.json: HTTP ${r.status}`);
  }
  return r.json();
}

function pickCities(cities) {
  const big = cities.filter((c) => c.population >= 1e5 && c.cell != null);
  const byLen = [...big].sort((a, b) => a.name.length - b.name.length);
  const growth = (c) => Number.isFinite(c.growth);
  return [
    { c: byLen[0], note: "short name" },
    { c: byLen[byLen.length - 1], note: "long name" },
    { c: big.find((c) => growth(c) && c.growth > 0.05) || big[3], note: "fast growth" },
    { c: big.find((c) => growth(c) && c.growth < 0) || big[5], note: "shrinking" },
    { c: { ...big[1], id: `${big[1].id}-nogrowth`, growth: null }, note: "no growth data" },
    { c: cities.find((c) => c.capital), note: "capital" },
    { c: big[0], note: "selected", selected: true },
  ].filter((p) => p.c);
}

function drawTier(sec, pick, nation, Rpx) {
  const colW = Rpx > 24 ? 300 : Rpx < 8 ? 200 : 250, rowH = Rpx > 24 ? 92 : 70;
  const perRow = perRowFor(colW);
  const rows = Math.ceil(pick.length / perRow);
  const cssW = colW * Math.min(perRow, pick.length) + 10, cssH = rows * rowH + 10;
  const ctx = makeCanvas(tierBlock(sec, TIER_TITLE[Rpx]), cssW, cssH);
  // A fake world and camera: city k sits at "cell" k, whose centre is where its banner stands.
  const pos = pick.map((p, k) => [
    colW * ((k % perRow) + 0.5), Math.floor(k / perRow) * rowH + rowH - 18,
  ]);
  const list = pick.map((p, k) => ({ ...p.c, cell: k, population: Math.max(p.c.population, 1e5) }));
  const w = {
    grid: { R: Rpx, cx: (i) => pos[i][0], cy: (i) => pos[i][1] },
    raw: { owner: pick.map((_, k) => k % PROVINCE_PALETTE.length) },
    provinceColor: PROVINCE_PALETTE, dim: null,
  };
  const cam = { scale: 1, w: cssW, h: cssH, toScreen: (x, y) => [x, y] };
  const selected = list.find((c, k) => pick[k].selected) || null;
  const order = [...list].sort((a, b) => b.population - a.population);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBanners(ctx, cam, w, { cities: order, selectedCity: selected }, nation.yields, nation);
  pick.forEach((p, k) => {
    text(ctx, p.note, pos[k][0], pos[k][1] + 6, { color: dimColor(), font: NOTE });
  });
}

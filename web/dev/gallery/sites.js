// Every site glyph at the size the map uses: forts, wonders, ports, airports, trade markers and
// plaques.
import {
  MODE_STYLE, drawAirport, drawPort, drawTradeMarker,
} from "../../js/render/art/improvements.js";
import {
  MOTIF_LABELS, WONDER_MOTIFS, drawFort, drawPlaque, drawWonder,
} from "../../js/render/art/sites.js";
import { SITE_RULES } from "../../js/ext/layers/model.js";
import {
  DPR, R, SMALL, TIERS, dimColor, makeCanvas, perRowFor, plainHex, section, text, tierBlock,
  tierName, worldAt,
} from "./ui.js";

const GRASS = "rgb(150,170,92)";
const MARKER_MODE = {
  cart: "truck", boat: "water", rail: "rail", plane: "air", barrel: "pipeline",
};
// Motifs a kind never uses on the map (ext/layers/model.js WONDER_MOTIF_BY_ID).
const UNUSED_MOTIFS = { natural: ["obelisk"], landmark: ["dam", "obelisk"] };

const fort = (label, f, tier, o = {}) => ({ label, kind: "fort", f, tier, ...o });
const GROUPS = [
  { name: "Forts", items: [
    ...["army", "navy", "air", "marines"]
      .flatMap((k) => ["major", "base"].map((t) => fort(`${k} ${t}`, k, t))),
    fort("navy inland", "navy", "base", { coastal: false }),
    fort("naval air station", "navy", "major", { airfield: true }),
    fort("guard site", "guard", "site"), fort("air guard", "air_guard", "base"),
    fort("reserve site", "reserve", "site"), fort("joint", "army", "major", { joint: true }),
    fort("caretaker", "air", "base", { muted: true }),
  ] },
  { name: "Wonders", items: Object.entries(WONDER_MOTIFS).flatMap(([k, motifs]) => motifs
    .filter((mo) => !(UNUSED_MOTIFS[k] || []).includes(mo))
    .map((mo, j) => ({
      label: MOTIF_LABELS[mo] || mo, kind: "wonder", w: k, motif: mo, rank: j === 0 ? 1 : 9,
    }))) },
  { name: "Ports & airports", items: [
    ...[0, 1, 2].map((t) => ({ label: `port tier ${t}`, kind: "port", tier: t, type: "coastal" })),
    { label: "Great Lakes", kind: "port", tier: 1, type: "great_lakes" },
    { label: "river port", kind: "port", tier: 2, type: "inland" },
    ...["L", "M", "S", "N", "cargo"]
      .map((h, t) => ({ label: `airport ${h}`, kind: "airport", tier: t })),
    ...Object.keys(MARKER_MODE).map((mk) => ({ label: `marker ${mk}`, kind: "marker", mk })),
  ] },
];

export function renderSites() {
  const sec = section("sites", "Sites",
      "Every site glyph at the four zoom tiers, at the size the map uses "
      + "(<code>ext/layers/model.js SITE_RULES</code>): forts by component and tier "
      + "(<code>render/art/sites.js drawFort</code>; a gold ring = joint base, greyed = caretaker "
      + "status), wonders by kind and motif (each wonder's motif is set by its id; gold star = "
      + "top three of its rule), ports by tonnage tier, airports by hub class, trade-route "
      + "markers, and a plaque.");
  for (const Rpx of TIERS) {
    const block = tierBlock(sec, tierName(Rpx));
    for (const grp of GROUPS) drawGroup(block, grp, Rpx);
  }
  const ctx = makeCanvas(tierBlock(sec, "Plaques", "drawPlaque at scale 1 and 1.2"), 640, 60);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawPlaque(ctx, "Banff National Park", 110, 8, { kind: "natural" });
  drawPlaque(ctx, "McGill University", 290, 8, { kind: "university", scale: 1.2 });
  drawPlaque(ctx, "Parliament Hill", 450, 8, { kind: "landmark" });
  drawPlaque(ctx, "Fort Henry", 580, 8, { kind: "fort" });
}

function drawGroup(block, grp, Rpx) {
  const colW = Math.max(Math.sqrt(3) * Rpx + 26, 84), rowH = Math.max(2.2 * Rpx + 30, 62);
  const perRow = perRowFor(colW);
  const rows = Math.ceil(grp.items.length / perRow);
  const ctx = makeCanvas(block, colW * Math.min(perRow, grp.items.length) + 10, rows * rowH + 8);
  const s = Rpx / R;
  grp.items.forEach((it, k) => {
    const px = colW * ((k % perRow) + 0.5), py = Math.floor(k / perRow) * rowH + rowH / 2 + 2;
    worldAt(ctx, px, py, 0, 0, s);
    plainHex(ctx, s, GRASS, "rgba(0,0,0,.2)");
    drawItem(ctx, it, Rpx, px, py);
    text(ctx, it.label, px, py + rowH / 2 - 7, { color: dimColor(), font: SMALL });
  });
}

/** One site glyph on the hex at css (px, py); the context is in that hex's world transform. */
function drawItem(ctx, it, Rpx, px, py) {
  const s = Rpx / R;
  if (it.kind === "fort") {
    const o = {
      tier: it.tier, joint: it.joint, muted: it.muted, coastal: it.coastal !== false,
      airfield: !!it.airfield,
    };
    drawFort(ctx, it.f, 0, 0, SITE_RULES.fort.size(it.tier, Rpx) / s, o);
  } else if (it.kind === "wonder") {
    const size = SITE_RULES.wonder.size(it.rank, Rpx) / s;
    drawWonder(ctx, it.w, 0, 0, size, { motif: it.motif, rank: it.rank });
  } else if (it.kind === "port") {
    drawPort(ctx, 0, 0, SITE_RULES.port.size(it.tier, Rpx) / s, { tier: it.tier, type: it.type });
  } else if (it.kind === "airport") {
    drawAirport(ctx, 0, 0, SITE_RULES.airport.size(it.tier, Rpx) / s, { tier: it.tier });
  } else {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawTradeMarker(ctx, it.mk, px, py, 16, MODE_STYLE[MARKER_MODE[it.mk]].color);
  }
}

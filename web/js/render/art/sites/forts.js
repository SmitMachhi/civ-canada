// National Defence properties as forts: one glyph, since the Directory of Federal Real Property
// names no service branch (docs/DATA_CONTRACTS.md military.json). A five-bastion star fort with
// barracks and a red flag; "major" adds a keep, "site" is a smaller outpost.
import { TAU, flag, groundShadow, ink, stamp, star } from "./paint.js";

const FORT = { wall: "#a8966a", accent: "#7a2a2a", flag: "#c8302c", pad: "rgba(122,42,42,.55)" };

/** A fort of tier "major" | "base" | "site", `size` = glyph width in ctx user units. */
export function drawFort(ctx, x, y, size, { tier = "base" } = {}) {
  stamp(ctx, `site:fort:${tier}`, x, y, size, { x0: -1.25, y0: -1.35, x1: 1.25, y1: 1.15 },
      (g, upx) => paintFort(g, upx, tier));
}

function paintFort(g, upx, tier) {
  const k = tier === "site" ? 0.72 : 1;
  groundShadow(g, 0.62, 1.0 * k, 0.26 * k);
  // a tinted ground pad, so the fort reads on any terrain (like a district plate)
  g.beginPath();
  g.ellipse(0, 0.42, 1.04 * k, 0.4 * k, 0, 0, TAU);
  g.fillStyle = FORT.pad;
  g.fill();
  ink(g, upx, 0.9, "rgba(30,20,10,.55)");
  g.save();
  g.scale(k, k);
  starFort(g, upx / k, tier);
  g.restore();
}

/** Walls seen at an angle (squashed vertically): a dark base, then the wall and parade ground. */
function walls(g, upx) {
  for (const [dy, fill] of [[0.25, "#6f6248"], [0.12, FORT.wall]]) {
    g.save();
    g.translate(0, dy);
    g.scale(1, 0.62);
    g.beginPath();
    star(g, 0, 0, 1.0, 5, 0.62, -Math.PI / 2);
    g.fillStyle = fill;
    g.fill();
    if (fill === FORT.wall) {
      ink(g, upx / 0.62 * 0.8, 1.1);
      g.beginPath();
      star(g, 0, 0, 0.6, 5, 0.7, -Math.PI / 2);
      g.fillStyle = "#b9a878";
      g.fill();
    }
    g.restore();
  }
}

function starFort(g, upx, tier) {
  walls(g, upx);
  // barracks blocks
  g.fillStyle = FORT.accent;
  for (const [bx, by] of [[-0.3, 0.02], [0.08, 0.18]]) {
    g.beginPath();
    g.rect(bx, by - 0.14, 0.26, 0.14);
    g.fill();
    ink(g, upx, 0.8);
  }
  if (tier !== "major") {
    flag(g, upx, 0.05, 0.0, 0.62, FORT.flag);
    return;
  }
  // keep
  g.fillStyle = FORT.wall;
  g.beginPath();
  g.rect(-0.18, -0.42, 0.36, 0.42);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#3a3020";
  for (let c = 0; c < 3; c++) {
    g.fillRect(-0.18 + c * 0.14, -0.5, 0.08, 0.08);
  }
  flag(g, upx, 0, -0.5, 0.7, FORT.flag);
}

// Ports: tiers, and the harbour stamp (water, timber quay, a coal barge or containers,
// a gantry crane or a derrick, bollards).
import { BOX, inkStroke, stamp } from "./stamp.js";

/**
 * 0, 1 or 2 by a port's tonnage `tons` (100M+, 25–100M, less). infrastructure.json has no
 * Canadian port yet and so no tier rule of its own: a port without `tons` is tier 2.
 */
export function portTier(p) {
  const t = p?.tons;
  return t == null ? 2 : t >= 1e8 ? 0 : t >= 2.5e7 ? 1 : 2;
}

/**
 * A harbour: timber quay on the water line, a gantry crane (big ports) or a derrick (small ones),
 * and containers for coastal ports or a coal barge for Great Lakes / river ports. Painted upright;
 * size = glyph width (user units).
 */
export function drawPort(ctx, x, y, size, { tier = 1, type = "coastal" } = {}) {
  const river = type === "inland" || type === "great_lakes";
  stamp(ctx, `imp:port:${tier}:${river ? "r" : "c"}`, x, y, size, BOX,
      (g, upx) => paintPort(g, upx, tier, river));
}

function paintPort(g, upx, tier, river) {
  // water strip under the quay
  g.fillStyle = "#3f7fa6";
  g.beginPath();
  g.moveTo(-1.05, 0.45);
  g.lineTo(1.05, 0.45);
  g.lineTo(0.95, 0.95);
  g.lineTo(-0.95, 0.95);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(220,240,255,.75)";
  g.lineWidth = 1 / upx;
  g.beginPath();
  g.moveTo(-0.8, 0.72); g.quadraticCurveTo(-0.65, 0.64, -0.5, 0.72);
  g.moveTo(0.1, 0.84); g.quadraticCurveTo(0.25, 0.76, 0.4, 0.84);
  g.stroke();
  // timber quay
  g.fillStyle = "#8a6238";
  g.beginPath();
  g.rect(-1.0, 0.28, 2.0, 0.2);
  g.fill();
  inkStroke(g, upx, 1);
  g.strokeStyle = "rgba(40,24,10,.6)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (let k = -0.8; k <= 0.85; k += 0.27) { g.moveTo(k, 0.48); g.lineTo(k, 0.6); }
  g.stroke();
  if (river) coalBarge(g, upx);
  else containers(g, upx, tier);
  // crane
  const col = "#d86a2a";
  g.strokeStyle = col;
  g.lineCap = "butt";
  if (tier <= 1) gantryCrane(g, upx, tier, col);
  else derrick(g, upx);
  // bollards
  g.fillStyle = "#2a2520";
  for (const bx of [-0.2, 0.55]) {
    g.beginPath();
    g.arc(bx, 0.3, 0.05, 0, Math.PI * 2);
    g.fill();
  }
}

/** A barge with coal heaps on the water. */
function coalBarge(g, upx) {
  g.fillStyle = "#5a4a3a";
  g.beginPath();
  g.moveTo(-0.95, 0.56);
  g.lineTo(0.15, 0.56);
  g.lineTo(0.05, 0.78);
  g.lineTo(-0.85, 0.78);
  g.closePath();
  g.fill();
  inkStroke(g, upx, 1);
  g.fillStyle = "#24211f";
  g.beginPath();
  g.ellipse(-0.6, 0.57, 0.18, 0.12, 0, Math.PI, 0);
  g.ellipse(-0.22, 0.57, 0.18, 0.12, 0, Math.PI, 0);
  g.fill();
}

/** Stacked containers on the quay. */
function containers(g, upx, tier) {
  const box = (bx, by, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.rect(bx, by, 0.36, 0.2);
    g.fill();
    inkStroke(g, upx, 0.9);
  };
  box(-0.95, 0.08, "#c2553a"); box(-0.57, 0.08, "#3a78a8");
  if (tier <= 1) { box(-0.76, -0.12, "#d8a23a"); box(-0.19, 0.08, "#4a8a4a"); }
  if (tier === 0) box(-0.38, -0.12, "#c2553a");
}

/** A gantry crane: two legs, a girder, a boom out over the water. */
function gantryCrane(g, upx, tier, col) {
  const h = tier === 0 ? -0.95 : -0.72;
  g.lineWidth = Math.max(1.6 / upx, 0.09);
  g.beginPath();
  g.moveTo(0.25, 0.3); g.lineTo(0.3, h); g.moveTo(0.75, 0.3); g.lineTo(0.7, h);
  g.stroke();
  g.fillStyle = col;
  g.beginPath();
  g.rect(0.12, h - 0.08, 1.0, 0.14);
  g.fill();
  inkStroke(g, upx, 0.9);
  g.strokeStyle = "rgba(30,20,10,.8)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  g.moveTo(1.0, h + 0.06); g.lineTo(1.0, 0.1);
  g.stroke();
  g.fillStyle = "#3a3a3a";
  g.fillRect(0.93, 0.08, 0.14, 0.08);
  // cross bracing
  g.strokeStyle = "rgba(150,60,20,.9)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  g.moveTo(0.27, -0.1); g.lineTo(0.73, h + 0.2); g.moveTo(0.73, -0.1); g.lineTo(0.27, h + 0.2);
  g.stroke();
}

/** A derrick: mast, jib and a hook. */
function derrick(g, upx) {
  g.lineWidth = Math.max(1.4 / upx, 0.08);
  g.beginPath();
  g.moveTo(0.45, 0.3); g.lineTo(0.45, -0.55); g.lineTo(0.95, -0.2);
  g.stroke();
  g.strokeStyle = "rgba(30,20,10,.8)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  g.moveTo(0.95, -0.2); g.lineTo(0.95, 0.2);
  g.stroke();
}

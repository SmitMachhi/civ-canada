// Airports: tiers by CanVec airport class, and the airfield stamp (apron, runways, terminal and
// tower, hangar, aircraft).
import { BOX, inkStroke, shadow, stamp } from "./stamp.js";

const CLASS_ORDER = { nas: 0, regional: 1, arctic: 2, other: 3 };

/** 0 National Airports System, 1 regional or local, 2 Arctic, 3 other, 4 no class. */
export const airportTier = (a) => CLASS_ORDER[a?.class] ?? 4;

/**
 * An airfield: a diagonal runway with threshold bars and centre dashes, a terminal and tower for
 * National Airports System, regional and Arctic airports, a hangar for the others, and a parked
 * plane for the first two tiers and for an airport with no class.
 */
export function drawAirport(ctx, x, y, size, { tier = 2 } = {}) {
  stamp(ctx, `imp:air:${tier}`, x, y, size, BOX, (g, upx) => paintAirport(g, upx, tier));
}

function plane(g, upx, x, y, k, rot, col = "#f4f1ea") {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(k, k);
  g.beginPath();
  g.moveTo(0, -1); g.quadraticCurveTo(0.12, -0.9, 0.12, -0.55);
  g.lineTo(0.12, -0.2); g.lineTo(0.95, 0.15); g.lineTo(0.95, 0.32); g.lineTo(0.12, 0.12);
  g.lineTo(0.1, 0.62); g.lineTo(0.38, 0.8); g.lineTo(0.38, 0.92); g.lineTo(0, 0.84);
  g.lineTo(-0.38, 0.92); g.lineTo(-0.38, 0.8); g.lineTo(-0.1, 0.62); g.lineTo(-0.12, 0.12);
  g.lineTo(-0.95, 0.32); g.lineTo(-0.95, 0.15); g.lineTo(-0.12, -0.2); g.lineTo(-0.12, -0.55);
  g.quadraticCurveTo(-0.12, -0.9, 0, -1);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.lineWidth = 0.9 / upx / k;
  g.strokeStyle = "rgba(28,24,30,.9)";
  g.stroke();
  g.restore();
}

function paintAirport(g, upx, tier) {
  shadow(g, 0.7, 1.0, 0.26, 0.22);
  // grass apron
  g.fillStyle = "rgba(120,140,80,.55)";
  g.beginPath();
  g.ellipse(0, 0.25, 1.08, 0.62, -0.42, 0, Math.PI * 2);
  g.fill();
  runways(g, upx, tier);
  if (tier <= 2) {
    terminal(g, upx, tier);
  } else {
    hangar(g, upx, tier);
  }
  if (tier <= 1 || tier === 4) {
    plane(g, upx, 0.55, -0.35, tier === 0 ? 0.48 : 0.4, 0.55, tier === 4 ? "#d9dee6" : "#f4f1ea");
  }
}

function runwayLength(tier) {
  if (tier <= 1) {
    return 1.12;
  }
  return tier <= 3 ? 0.95 : 0.88;
}

/** The runway with its centre line and threshold marks; a second runway for the top tiers. */
function runways(g, upx, tier) {
  const len = runwayLength(tier), wid = tier <= 1 ? 0.2 : 0.15;
  g.save();
  g.translate(0, 0.25);
  g.rotate(-0.42);
  g.fillStyle = "#4a4a4e";
  g.beginPath();
  g.rect(-len, -wid / 2, 2 * len, wid);
  g.fill();
  inkStroke(g, upx, 0.9, "rgba(20,20,24,.8)");
  g.strokeStyle = "#f2efe4";
  g.lineWidth = Math.max(0.8 / upx, wid * 0.12);
  g.setLineDash([0.12, 0.09]);
  g.beginPath();
  g.moveTo(-len + 0.22, 0); g.lineTo(len - 0.22, 0);
  g.stroke();
  g.setLineDash([]);
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (const e of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      const yy = (k / 2.6) * (wid / 2);
      g.moveTo(e * (len - 0.04), yy); g.lineTo(e * (len - 0.15), yy);
    }
  }
  g.stroke();
  // second runway for the top tiers
  if (tier === 0) {
    g.fillStyle = "#55555a";
    g.beginPath();
    g.rect(-len * 0.7, -0.42, 1.4 * len, wid * 0.8);
    g.fill();
    inkStroke(g, upx, 0.8, "rgba(20,20,24,.7)");
  }
  g.restore();
}

function terminalWidth(tier) {
  if (tier === 0) {
    return 0.95;
  }
  return tier === 1 ? 0.75 : 0.5;
}

/** A terminal block with blue glazing and a control tower. */
function terminal(g, upx, tier) {
  const tw = terminalWidth(tier);
  g.fillStyle = "#e7e2d6";
  g.beginPath();
  g.rect(-0.95, -0.55, tw, 0.34);
  g.fill();
  inkStroke(g, upx, 1);
  g.fillStyle = "#4a86b8";
  g.fillRect(-0.9, -0.48, tw - 0.1, 0.1);
  g.fillStyle = "#d9d3c4";
  g.beginPath();
  g.rect(-0.95 + tw + 0.04, -0.95, 0.16, 0.74);
  g.fill();
  inkStroke(g, upx, 1);
  g.fillStyle = "#4a86b8";
  g.beginPath();
  g.moveTo(-0.95 + tw - 0.01, -1.02); g.lineTo(-0.95 + tw + 0.25, -1.02);
  g.lineTo(-0.95 + tw + 0.22, -0.88); g.lineTo(-0.95 + tw + 0.02, -0.88); g.closePath();
  g.fill();
  inkStroke(g, upx, 0.9);
}

/** A hangar: a curved roof shed (cargo fields get a crate beside it). */
function hangar(g, upx, tier) {
  g.fillStyle = tier === 4 ? "#8a8f96" : "#b9a888";
  g.beginPath();
  g.moveTo(-0.95, -0.2);
  g.lineTo(-0.95, -0.4);
  g.quadraticCurveTo(-0.65, -0.78, -0.35, -0.4);
  g.lineTo(-0.35, -0.2);
  g.closePath();
  g.fill();
  inkStroke(g, upx, 1);
  if (tier === 4) {
    g.fillStyle = "#b8874a";
    g.beginPath();
    g.rect(-0.28, -0.42, 0.24, 0.22);
    g.fill();
    inkStroke(g, upx, 0.9);
  }
}

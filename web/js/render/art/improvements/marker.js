// The trade-mode marker: a small medallion with a boat, a train, a plane, a barrel or a cart.
import { stamp } from "./stamp.js";

/**
 * A round marker for a route: a bronze-rimmed disk with a cart, boat, train, plane or barrel.
 * Screen units.
 */
export function drawTradeMarker(ctx, kind, x, y, size, ring = "#c9a45c") {
  stamp(ctx, `imp:mk:${kind}:${ring}`, x, y, size, { x0: -1.2, y0: -1.2, x1: 1.2, y1: 1.3 },
      (g, upx) => paintMarker(g, upx, kind, ring));
}

function paintMarker(g, upx, kind, ring) {
  g.fillStyle = "rgba(10,6,2,.35)";
  g.beginPath();
  g.arc(0, 0.1, 1.02, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2a2016";
  g.beginPath();
  g.arc(0, 0, 0.98, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = Math.max(1.4 / upx, 0.14);
  g.strokeStyle = ring;
  g.stroke();
  g.fillStyle = "#f3e6c4";
  g.strokeStyle = "#f3e6c4";
  g.lineWidth = Math.max(1 / upx, 0.09);
  g.beginPath();
  if (kind === "boat") {
    markBoat(g);
  } else if (kind === "rail") {
    markTrain(g);
  } else if (kind === "plane") {
    markPlane(g);
  } else if (kind === "barrel") {
    markBarrel(g, upx);
  } else {
    markCart(g, upx);
  }
}

function markBoat(g) {
  g.moveTo(-0.62, 0.05);
  g.lineTo(0.62, 0.05);
  g.lineTo(0.42, 0.38);
  g.lineTo(-0.45, 0.38);
  g.closePath();
  g.fill();
  g.beginPath();
  g.rect(-0.38, -0.28, 0.3, 0.3);
  g.rect(-0.04, -0.28, 0.3, 0.3);
  g.fill();
  g.beginPath();
  g.moveTo(-0.7, 0.55);
  g.quadraticCurveTo(-0.35, 0.45, 0, 0.55);
  g.quadraticCurveTo(0.35, 0.65, 0.7, 0.55);
  g.stroke();
}

function markTrain(g) {
  g.rect(-0.62, -0.38, 0.7, 0.62);
  g.rect(0.12, -0.18, 0.5, 0.42);
  g.fill();
  g.fillStyle = "#2a2016";
  g.beginPath();
  g.rect(-0.5, -0.26, 0.24, 0.2);
  g.fill();
  g.fillStyle = "#f3e6c4";
  wheels(g, [-0.42, 0, 0.42], 0.36, 0.14);
}

/** Filled discs of radius r at (cx, y) for each cx, in one path. */
function wheels(g, xs, y, r) {
  g.beginPath();
  for (const cx of xs) {
    g.moveTo(cx + r, y);
    g.arc(cx, y, r, 0, Math.PI * 2);
  }
  g.fill();
}

function markPlane(g) {
  g.moveTo(0.7, 0);
  g.lineTo(-0.5, -0.12);
  g.lineTo(-0.2, -0.62);
  g.lineTo(-0.38, -0.62);
  g.lineTo(-0.72, -0.1);
  g.lineTo(-0.72, 0.1);
  g.lineTo(-0.38, 0.62);
  g.lineTo(-0.2, 0.62);
  g.lineTo(-0.5, 0.12);
  g.closePath();
  g.fill();
}

function markBarrel(g, upx) {
  g.ellipse(0, -0.42, 0.4, 0.13, 0, 0, Math.PI * 2);
  g.moveTo(-0.4, -0.42);
  g.lineTo(-0.4, 0.42);
  g.ellipse(0, 0.42, 0.4, 0.13, 0, Math.PI, 0, true);
  g.lineTo(0.4, -0.42);
  g.fill();
  g.strokeStyle = "#2a2016";
  g.lineWidth = Math.max(0.9 / upx, 0.07);
  g.beginPath();
  g.moveTo(-0.4, -0.12);
  g.lineTo(0.4, -0.12);
  g.moveTo(-0.4, 0.16);
  g.lineTo(0.4, 0.16);
  g.stroke();
}

/** A covered cart. */
function markCart(g, upx) {
  g.moveTo(-0.62, 0.15);
  g.lineTo(0.5, 0.15);
  g.lineTo(0.5, -0.1);
  g.quadraticCurveTo(-0.06, -0.75, -0.62, -0.1);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(0.5, 0.02);
  g.lineTo(0.78, -0.08);
  g.stroke();
  g.fillStyle = "#2a2016";
  g.beginPath();
  g.moveTo(-0.38, -0.32);
  g.quadraticCurveTo(-0.06, -0.52, 0.26, -0.32);
  g.lineWidth = 0.8 / upx;
  g.strokeStyle = "#2a2016";
  g.stroke();
  g.fillStyle = "#f3e6c4";
  wheels(g, [-0.38, 0.3], 0.38, 0.2);
  g.fillStyle = "#2a2016";
  wheels(g, [-0.38, 0.3], 0.38, 0.06);
}

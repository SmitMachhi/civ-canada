// Naval and air bases: a harbour fort with a pier and a moored ship; runways, a hangar, a tower
// and parked aircraft.
import { TAU, flag, ink, star } from "./paint.js";

export function paintNavalFort(g, upx, pal, tier, sea) {
  // water in front (inland sites: a paved yard), a stone quay wall, a slipway shed and an anchor
  // emblem
  g.fillStyle = sea ? "#3f7fa6" : "#8a8a86";
  g.beginPath();
  g.moveTo(-1.1, 0.5); g.lineTo(1.1, 0.5); g.lineTo(1.0, 0.95); g.lineTo(-1.0, 0.95); g.closePath();
  g.fill();
  g.fillStyle = pal.wall;
  g.beginPath();
  g.moveTo(-1.0, 0.52);
  g.lineTo(-0.9, 0.12);
  g.lineTo(0.9, 0.12);
  g.lineTo(1.0, 0.52);
  g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.strokeStyle = "rgba(40,40,50,.45)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  g.moveTo(-0.95, 0.32); g.lineTo(0.95, 0.32);
  for (let x = -0.7; x < 0.9; x += 0.3) {
    g.moveTo(x, 0.12);
    g.lineTo(x, 0.32);
    g.moveTo(x + 0.15, 0.32);
    g.lineTo(x + 0.15, 0.52);
  }
  g.stroke();
  // shed with a pitched roof
  g.fillStyle = "#d8d2c4";
  g.beginPath();
  g.rect(-0.8, -0.28, 0.7, 0.4);
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = pal.accent;
  g.beginPath();
  g.moveTo(-0.86, -0.26); g.lineTo(-0.45, -0.56); g.lineTo(-0.04, -0.26); g.closePath();
  g.fill();
  ink(g, upx, 1);
  anchorMedallion(g, upx, pal);
  if (tier === "major" && sea) warship(g, upx, pal);
}

function anchorMedallion(g, upx, pal) {
  g.beginPath();
  g.arc(0.42, -0.18, 0.34, 0, TAU);
  g.fillStyle = pal.accent;
  g.fill();
  ink(g, upx, 1);
  g.strokeStyle = "#f2ead6";
  g.lineWidth = Math.max(1.2 / upx, 0.06);
  g.beginPath();
  g.moveTo(0.42, -0.4); g.lineTo(0.42, 0.04);
  g.moveTo(0.3, -0.3); g.lineTo(0.54, -0.3);
  g.moveTo(0.24, -0.08); g.quadraticCurveTo(0.42, 0.12, 0.6, -0.08);
  g.stroke();
  g.beginPath();
  g.arc(0.42, -0.44, 0.05, 0, TAU);
  g.stroke();
}

/** A grey warship at the quay. */
function warship(g, upx, pal) {
  g.fillStyle = "#6a7480";
  g.beginPath();
  g.moveTo(-0.95, 0.6);
  g.lineTo(0.75, 0.6);
  g.lineTo(0.95, 0.56);
  g.lineTo(0.7, 0.8);
  g.lineTo(-0.85, 0.8);
  g.closePath();
  g.fill();
  ink(g, upx, 0.9);
  g.fillStyle = "#8a949e";
  g.beginPath();
  g.rect(-0.35, 0.46, 0.4, 0.14); g.rect(-0.2, 0.36, 0.14, 0.1);
  g.fill();
  ink(g, upx, 0.8);
  flag(g, upx, 0.86, 0.12, 0.6, pal.flag);
}

export function paintAirBase(g, upx, pal, tier, emblem = "star") {
  // airstrip, an arched hangar and a winged roundel
  airstrip(g, upx);
  // hangar
  g.fillStyle = pal.wall;
  g.beginPath();
  g.moveTo(-0.95, 0.2);
  g.lineTo(-0.95, -0.05);
  g.bezierCurveTo(-0.9, -0.52, -0.1, -0.52, -0.05, -0.05);
  g.lineTo(-0.05, 0.2);
  g.closePath();
  g.fill();
  ink(g, upx, 1);
  g.fillStyle = "#3a3c40";
  g.beginPath();
  g.rect(-0.72, -0.04, 0.44, 0.24);
  g.fill();
  roundel(g, upx, pal, emblem);
  if (tier === "major") parkedJet(g, upx);
}

function airstrip(g, upx) {
  g.save();
  g.translate(0, 0.42);
  g.rotate(-0.12);
  g.fillStyle = "#55585c";
  g.beginPath();
  g.rect(-1.05, -0.11, 2.1, 0.22);
  g.fill();
  ink(g, upx, 0.9);
  g.strokeStyle = "#f2efe4";
  g.lineWidth = 0.9 / upx;
  g.setLineDash([0.14, 0.1]);
  g.beginPath();
  g.moveTo(-0.85, 0); g.lineTo(0.85, 0);
  g.stroke();
  g.setLineDash([]);
  g.restore();
}

/** A winged roundel with a star, or a small anchor (Navy / Marine Corps aviation). */
function roundel(g, upx, pal, emblem) {
  g.fillStyle = pal.accent;
  g.beginPath();
  g.moveTo(0.05, -0.3);
  g.lineTo(0.98, -0.42);
  g.lineTo(0.9, -0.28);
  g.lineTo(0.55, -0.16);
  g.lineTo(0.05, -0.16);
  g.closePath();
  g.fill();
  ink(g, upx, 0.9);
  g.beginPath();
  g.arc(0.42, -0.24, 0.24, 0, TAU);
  g.fillStyle = "#f2ead6";
  g.fill();
  ink(g, upx, 0.9);
  if (emblem === "anchor") {
    // a small anchor in the roundel (Navy / Marine Corps aviation)
    g.strokeStyle = pal.accent;
    g.lineWidth = Math.max(1.2 / upx, 0.045);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0.42, -0.38); g.lineTo(0.42, -0.1);
    g.moveTo(0.34, -0.31); g.lineTo(0.5, -0.31);
    g.moveTo(0.3, -0.18); g.quadraticCurveTo(0.42, -0.04, 0.54, -0.18);
    g.stroke();
    g.lineCap = "butt";
  } else {
    g.beginPath();
    star(g, 0.42, -0.24, 0.17, 5, 0.42);
    g.fillStyle = pal.accent;
    g.fill();
  }
}

function parkedJet(g, upx) {
  g.save();
  g.translate(0.55, 0.18);
  g.rotate(-0.2);
  g.fillStyle = "#c8ccd2";
  g.beginPath();
  g.moveTo(0.38, 0);
  g.lineTo(-0.3, -0.05);
  g.lineTo(-0.1, -0.3);
  g.lineTo(-0.2, -0.3);
  g.lineTo(-0.42, -0.05);
  g.lineTo(-0.5, -0.14);
  g.lineTo(-0.56, -0.14);
  g.lineTo(-0.5, 0);
  g.lineTo(-0.56, 0.14);
  g.lineTo(-0.5, 0.14);
  g.lineTo(-0.42, 0.05);
  g.lineTo(-0.2, 0.3);
  g.lineTo(-0.1, 0.3);
  g.lineTo(-0.3, 0.05);
  g.closePath();
  g.fill();
  ink(g, upx, 0.8);
  g.restore();
}

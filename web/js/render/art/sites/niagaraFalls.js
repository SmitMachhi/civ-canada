// Niagara Falls from below the Horseshoe: the curved crest of green water breaking white, the
// gorge walls either side, a column of mist over the bowl and a tour boat on the lower river.
import { boat, fallingWater, mist, streaks } from "./landmarkParts.js";
import { fillInk, ink, roundTree } from "./paint.js";

// The crest: an arc from the left arm (front) back to the bowl's far side and out to the right.
const crestY = (x) => -0.66 + 0.5 * x * x;

export function paintNiagaraFalls(g, upx) {
  upperRiver(g, upx);
  curtain(g, upx);
  gorge(g, upx);
  lowerRiver(g, upx);
  mist(g, 0.08, -0.05, 0.7, 0.62, 5);
  boat(g, upx, 0.3, 0.3, 0.2);
}

/** The river above the falls, flat and green-blue, running back to the far bank. */
function upperRiver(g, upx) {
  // the far bank: a strip of woods along a straight horizon
  g.beginPath();
  g.rect(-0.92, -1.08, 1.84, 0.16);
  fillInk(g, upx, "#4f7a3a", 0.8);
  for (const [x, r] of [[-0.62, 0.1], [-0.3, 0.12], [0.1, 0.1], [0.42, 0.12], [0.72, 0.1]]) {
    roundTree(g, upx, x, -0.98, r, "#5f8f3e");
  }
  g.beginPath();
  g.moveTo(-0.9, -0.92);
  g.lineTo(0.9, -0.92);
  g.lineTo(0.9, crestY(0.82));
  g.lineTo(0.82, crestY(0.82) + 0.02);
  for (let x = 0.8; x >= -0.82; x -= 0.1) {
    g.lineTo(x, crestY(x));
  }
  g.lineTo(-0.9, crestY(-0.82));
  g.closePath();
  fillInk(g, upx, "#3f8a8c", 0.8);
  g.strokeStyle = "rgba(230,250,245,.6)";
  g.lineWidth = 0.8 / upx;
  g.beginPath();
  for (const [x, y] of [[-0.4, -0.72], [0.15, -0.86], [0.5, -0.66]]) {
    g.moveTo(x - 0.1, y);
    g.quadraticCurveTo(x, y - 0.03, x + 0.1, y);
  }
  g.stroke();
}

/** The falling sheet: from the horseshoe crest down to the foam at the bowl's foot. */
function curtain(g, upx) {
  const foot = 0.1;
  const path = () => {
    g.beginPath();
    g.moveTo(-0.82, crestY(-0.82));
    for (let x = -0.72; x <= 0.83; x += 0.1) {
      g.lineTo(x, crestY(x));
    }
    g.lineTo(0.82, foot + 0.06);
    g.quadraticCurveTo(0, foot - 0.06, -0.82, foot + 0.06);
    g.closePath();
  };
  path();
  fallingWater(g, upx, -0.66, foot);
  streaks(g, upx, -0.78, 0.78, crestY, foot, 11);
  // the far wall of the bowl is in the mist's shade: darken the back of the curtain
  g.save();
  path();
  g.clip();
  const sh = g.createRadialGradient(0, -0.3, 0.05, 0, -0.3, 0.6);
  sh.addColorStop(0, "rgba(60,110,110,.25)");
  sh.addColorStop(1, "rgba(60,110,110,0)");
  g.fillStyle = sh;
  g.fillRect(-1, -1, 2, 1.2);
  g.restore();
}

/** The gorge walls: brown rock faces with a wooded rim, left and right. */
function gorge(g, upx) {
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 0.98, -0.42);
    g.lineTo(s * 0.8, crestY(0.8) - 0.04);
    g.lineTo(s * 0.74, 0.2);
    g.lineTo(s * 0.98, 0.36);
    g.closePath();
    fillInk(g, upx, s < 0 ? "#9a8064" : "#6e5a46", 1);
    g.beginPath();
    g.ellipse(s * 0.9, -0.42, 0.16, 0.07, 0, 0, Math.PI * 2);
    fillInk(g, upx, "#4f7a3a", 0.8);
  }
  roundTree(g, upx, -0.86, -0.4, 0.16, "#5f8f3e");
  roundTree(g, upx, 0.9, -0.36, 0.14, "#4f7a3a");
}

/** The lower river: dark green water with foam lines, inside the plinth's top. */
function lowerRiver(g, upx) {
  g.save();
  g.beginPath();
  g.ellipse(0, 0.36, 0.96, 0.33, 0, 0, Math.PI * 2);
  g.clip();
  g.beginPath();
  g.moveTo(-0.8, 0.14);
  g.quadraticCurveTo(0, 0.02, 0.8, 0.14);
  g.lineTo(1, 0.8);
  g.lineTo(-1, 0.8);
  g.closePath();
  g.fillStyle = "#2f7a78";
  g.fill();
  g.strokeStyle = "rgba(240,252,250,.8)";
  g.lineWidth = 0.9 / upx;
  g.beginPath();
  for (const [x, y] of [[-0.5, 0.24], [-0.1, 0.18], [0.5, 0.42], [-0.45, 0.46]]) {
    g.moveTo(x - 0.16, y);
    g.quadraticCurveTo(x, y - 0.05, x + 0.16, y);
  }
  g.stroke();
  g.restore();
  g.beginPath();
  g.moveTo(-0.8, 0.14);
  g.quadraticCurveTo(0, 0.02, 0.8, 0.14);
  ink(g, upx, 0.7, "rgba(255,255,255,.9)");
}

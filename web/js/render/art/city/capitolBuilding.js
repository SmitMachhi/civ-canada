// The capitol building: a long marble block with a portico, a drum and a dome with a lantern.
import { css, shade } from "../../../color.js";
import { P, fillPoly, foot } from "./iso.js";

/** The capitol at the hex centre; q is the complex's unit (capitol.js capitolExtent). */
export function drawCapitol(p, q) {
  const g = p.g;
  const wingH = q * 0.55;
  const F = foot(0, 0, q * 0.95, q * 2.5);
  p.shadow(F, q * 1.4);
  p.box(F, 0, wingH, P.marble);
  // centre block, a little taller
  const Fc = foot(0, 0, q * 1.05, q * 0.95);
  p.box(Fc, 0, wingH * 1.25, P.marble);
  // portico on the SE face with columns
  const Fp = foot(q * 1.25, 0, q * 0.3, q * 0.6);
  const por = p.box(Fp, 0, wingH * 1.1, shade(P.marble, -0.02));
  // pediment
  const apex = [(por.S[0] + por.E[0]) / 2, (por.S[1] + por.E[1]) / 2 - q * 0.28];
  fillPoly(g, [por.S, por.E, apex], css(shade(P.marble, -0.12)));
  if (p.detail >= 1) {
    const [, E, S] = Fp;
    g.beginPath();
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      const bx = S[0] + (E[0] - S[0]) * t, by = S[1] + (E[1] - S[1]) * t;
      g.moveTo(bx, by - q * 0.05);
      g.lineTo(bx, by - wingH * 1.0);
    }
    g.strokeStyle = "rgba(255,255,250,.85)";
    g.lineWidth = Math.max(p.px(0.6), q * 0.05);
    g.stroke();
  }
  // drum (a short cylinder) on the centre block
  const z = wingH * 1.25;
  const rx = q * 0.78, ry = rx * 0.5, dh = q * 0.55;
  const cy = -z;
  capitolDrum(p, q, cy, rx, ry, dh);
  capitolDome(p, q, cy - dh, rx * 0.9, ry);
}

function capitolDrum(p, q, cy, rx, ry, dh) {
  const g = p.g;
  const drum = g.createLinearGradient(-rx, 0, rx, 0);
  drum.addColorStop(0, css(shade(P.dome, 0.0)));
  drum.addColorStop(0.45, css(shade(P.dome, -0.08)));
  drum.addColorStop(1, css(shade(P.dome, -0.4)));
  g.beginPath();
  g.ellipse(0, cy, rx, ry, 0, 0, Math.PI);
  g.lineTo(-rx, cy - dh);
  g.ellipse(0, cy - dh, rx, ry, 0, Math.PI, 2 * Math.PI);
  g.closePath();
  g.fillStyle = drum;
  g.fill();
  g.beginPath();
  g.ellipse(0, cy - dh, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = css(shade(P.dome, -0.12));
  g.fill();
  if (p.detail < 1) {
    return;
  }
  g.beginPath();
  for (let k = 1; k < 10; k++) {
    const a = Math.PI - (k * Math.PI) / 10;
    const cx = Math.cos(a) * rx;
    g.moveTo(cx, cy + Math.sin(a) * ry - q * 0.04);
    g.lineTo(cx, cy + Math.sin(a) * ry - dh + q * 0.04);
  }
  g.strokeStyle = "rgba(120,110,95,.45)";
  g.lineWidth = Math.max(p.px(0.5), q * 0.035);
  g.stroke();
}

/** Dome: a tall half-ellipse with a highlight from the upper left, ribs, lantern and statue. */
function capitolDome(p, q, dy, dr, ry) {
  const g = p.g;
  const dhh = q * 1.05;
  const dome = g.createRadialGradient(
      -dr * 0.35, dy - dhh * 0.6, dr * 0.05, 0, dy - dhh * 0.3, dr * 1.25);
  dome.addColorStop(0, "#ffffff");
  dome.addColorStop(0.5, css(P.dome));
  dome.addColorStop(1, css(shade(P.dome, -0.42)));
  g.beginPath();
  g.ellipse(0, dy, dr, ry * 0.9, 0, 0, Math.PI);
  g.ellipse(0, dy, dr, dhh, 0, Math.PI, 0);
  g.closePath();
  g.fillStyle = dome;
  g.fill();
  g.strokeStyle = "rgba(60,50,40,.4)";
  g.lineWidth = p.px(0.6);
  g.stroke();
  if (p.detail >= 1) {
    // ribs
    g.beginPath();
    for (const f of [-0.55, 0, 0.55]) {
      g.moveTo(dr * f, dy + ry * 0.9 * Math.sqrt(1 - f * f) * 0.9);
      g.quadraticCurveTo(dr * f * 0.95, dy - dhh * 0.7, 0, dy - dhh);
    }
    g.strokeStyle = "rgba(150,140,120,.45)";
    g.lineWidth = p.px(0.5);
    g.stroke();
  }
  // lantern and statue
  const lw = Math.max(q * 0.16, p.px(1.2)), lh = q * 0.36;
  g.fillStyle = css(shade(P.dome, -0.05));
  g.fillRect(-lw, dy - dhh - lh, lw * 2, lh + q * 0.04);
  g.fillStyle = css(shade(P.dome, -0.35));
  g.fillRect(0, dy - dhh - lh, lw, lh + q * 0.04);
  g.beginPath();
  g.arc(0, dy - dhh - lh - lw * 0.5, lw * 0.75, 0, Math.PI * 2);
  g.fillStyle = "#c9a45c";
  g.fill();
}

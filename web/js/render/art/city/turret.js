// A round turret under a conical roof, for châteaux and castles on city tiles.
import { css, shade } from "../../../color.js";
import { foot } from "./iso.js";

/**
 * A turret standing at screen (x, y): a cylinder of radius r and height h in `wall`, lit on the
 * left, under a cone of height hr in `roof`, with a small finial.
 */
export function turret(p, x, y, r, h, hr, wall, roof) {
  const g = p.g, ry = r * 0.5;
  p.shadow(foot(x, y, r * 0.7, r * 0.7), h + hr * 0.5);
  const wg = g.createLinearGradient(x - r, 0, x + r, 0);
  wg.addColorStop(0, css(shade(wall, 0.12)));
  wg.addColorStop(0.45, css(wall));
  wg.addColorStop(1, css(shade(wall, -0.38)));
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, Math.PI);
  g.lineTo(x - r, y - h);
  g.ellipse(x, y - h, r, ry, 0, Math.PI, 0, true);
  g.closePath();
  g.fillStyle = wg;
  g.fill();
  if (p.detail >= 1) {
    // a ring of small windows under the eaves
    g.fillStyle = "rgba(40,30,24,.55)";
    for (const t of [-0.55, -0.1, 0.35]) {
      const wx = x + t * r, ww = Math.max(r * 0.16, p.px(0.5));
      g.fillRect(wx - ww / 2, y - h * 0.78, ww, h * 0.22);
    }
  }
  const top = y - h - hr;
  const rg = g.createLinearGradient(x - r, 0, x + r, 0);
  rg.addColorStop(0, css(shade(roof, 0.2)));
  rg.addColorStop(0.5, css(roof));
  rg.addColorStop(1, css(shade(roof, -0.32)));
  g.beginPath();
  g.ellipse(x, y - h, r * 1.1, ry * 1.1, 0, 0, Math.PI);
  g.lineTo(x, top);
  g.closePath();
  g.fillStyle = rg;
  g.fill();
  g.beginPath();
  g.moveTo(x, top);
  g.lineTo(x, top - hr * 0.25);
  g.strokeStyle = "rgba(50,40,30,.9)";
  g.lineWidth = Math.max(p.px(0.5), r * 0.08);
  g.stroke();
}

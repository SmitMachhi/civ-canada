// Edges of the static map: province colour bands and border lines, and the sea mist beyond the
// world rectangle.
import { css } from "../../color.js";
import { strokeSegs } from "../art/water.js";

export function drawBorders(ctx, w, s, Rpx, lens) {
  // Inner colour band per province (Civ-style), then the edge lines.
  for (const [st, segs] of w.bands) {
    ctx.beginPath();
    for (let k = 0; k < segs.length; k += 8) {
      ctx.moveTo(segs[k], segs[k + 1]);
      ctx.lineTo(segs[k + 2], segs[k + 3]);
      ctx.lineTo(segs[k + 6], segs[k + 7]);
      ctx.lineTo(segs[k + 4], segs[k + 5]);
      ctx.closePath();
    }
    ctx.fillStyle = css(w.provinceColor[st], lens ? 0.45 : 0.62);
    ctx.fill();
  }
  // The smoothed shore (render/art/water.js drawShore) draws the waterline; a stroke along the hex
  // edges here would bring the hex staircase back, so it is only drawn when hexes are too small
  // for the shore pass's lobes.
  if (Rpx < 4) {
    strokeSegs(ctx, w.coastLines, "rgba(240,226,180,.5)", 1.1 / s);
  }
  const provinceW = Math.max(0.8, Math.min(2, Rpx * 0.08)) / s;
  strokeSegs(ctx, w.provinceLines, "rgba(15,10,5,.55)", provinceW);
  const nationW = Math.max(1.2, Math.min(3, Rpx * 0.12)) / s;
  strokeSegs(ctx, w.nationLines, "rgba(255,232,160,.85)", nationW);
}

export function drawEdgeFog(ctx, vp, W, H) {
  const band = 260;
  const v = vp;
  if (v.x0 > band && v.y0 > band && v.x1 < W - band && v.y1 < H - band) {
    return;
  }
  // Beyond the map: misty deep ocean (not grey), so tall/portrait screens read as open sea.
  const fog = (a) => `rgba(24,48,74,${a})`;
  // Outside the rectangle: solid sea mist.
  ctx.fillStyle = fog(0.92);
  const big = 1e5;
  ctx.fillRect(-big, -big, 2 * big + W, big); ctx.fillRect(-big, H, 2 * big + W, big);
  ctx.fillRect(-big, 0, big, H); ctx.fillRect(W, 0, big, H);
  // Soft gradient bands along each edge.
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, fog(0.92)); g.addColorStop(0.3, fog(0.3)); g.addColorStop(1, fog(0));
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, band, 0, 0, W, band);
  edge(0, H, 0, H - band, 0, H - band, W, band);
  edge(0, 0, band, 0, 0, 0, band, H);
  edge(W, 0, W - band, 0, W - band, 0, band, H);
  // No cloud puffs: soft radial blobs read as a rendering glitch; flat mist bands read as open sea.
}

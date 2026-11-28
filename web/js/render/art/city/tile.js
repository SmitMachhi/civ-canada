// Painting a whole city tile: ground, one shadow pass, then the standing items back to front.
import { css, shade } from "../../../color.js";
import { paintGrid } from "./grid.js";
import { hexPath } from "./iso.js";
import { Painter } from "./painter.js";
import { SIGNATURES } from "./signature.js";
import { cityClass } from "./size.js";
import { paintVillage } from "./village.js";

/** `sigId`: the city's signature landmark (city/signature.js), or null. */
export function paintTile(g, city, R, Rpx, dev, detail, col, seed, sigId) {
  const cls = cityClass(city.population);
  const sCss = Rpx / R;
  const p = new Painter(g, R, sCss, dev, detail, col);
  const items = cls.village ? paintVillage(p, seed, col, Rpx)
    : paintGrid(p, cls, seed, Rpx, SIGNATURES[sigId] || null);
  items.sort((a, b) => a.y - b.y);

  // All cast shadows first, as one fill so overlapping shadows don't darken twice, then the
  // buildings. The shadow geometry comes from a dry run of the same draw calls against a context
  // that paints nothing.
  prepassShadows(p, items);
  g.fillStyle = "rgba(22,18,12,.3)";
  g.fill(p.shadows);
  p.shadows = new Path2D(); // the real pass adds the same shapes again; they are dropped
  for (const it of items) {
    it.draw();
  }

  // No hex rim: the built-up area fades into the land around it, and the province shows only
  // through accents (roof trims, crowns, steeples, water-tower bands). Up close a faint hairline
  // keeps the city hex findable.
  if (detail >= 2 && !cls.village) {
    hexPath(g, 0, 0, R, 0.95);
    g.lineJoin = "round";
    g.strokeStyle = css(shade(col, 0.1), 0.25);
    g.lineWidth = p.px(1);
    g.stroke();
  }
}

/**
 * Run each item's draw with a context that swallows paint, so only the shadow geometry is
 * collected.
 */
function prepassShadows(p, items) {
  const real = p.g;
  p.g = NULL_CTX;
  for (const it of items) {
    it.draw();
  }
  p.g = real;
}

const NULL_CTX = new Proxy(
  {},
  {
    get(_, key) {
      if (key === "createLinearGradient" || key === "createRadialGradient") {
        return () => ({ addColorStop() {} });
      }
      return () => {};
    },
    set() {
      return true;
    },
  },
);

// City tiles of the static map, and the mid-rise blocks big metros spill into their neighbours.
import { drawCityTile, cityTileVisible, cityIsDot, metroSpill } from "../art/city.js";

export function drawCityTiles(ctx, w, Rpx, s, lod, selectedCity, vp) {
  const { grid } = w;
  const R = grid.R;
  // Only cities near the viewport: every tile is a cached sprite, and painting sprites for the
  // whole country at a new zoom is what made the first render at each zoom slow. 3R covers the
  // tallest skyline and the capital dome.
  const m = 3 * R;
  const off = (x, y) => x < vp.x0 - m || x > vp.x1 + m || y < vp.y0 - m || y > vp.y1 + m;
  for (const [cell, city] of w.cityByCell) {
    if (!cityTileVisible(city, Rpx)) {
      continue;
    }
    if (vp && off(grid.cx(cell), grid.cy(cell))) {
      continue;
    }
    const provinceColor = w.provinceColor[w.raw.owner[cell]] || [200, 200, 200];
    drawCityTile(ctx, city, grid.cx(cell), grid.cy(cell), R, {
      Rpx, s, lod, provinceColor, seed: cell, selected: city === selectedCity,
    });
  }
  // Big metros spill their mid-rise blocks into the most built-up neighbouring hexes, so a skyline
  // reads as a cluster across several hexes rather than one tower hex in a ring of suburbs.
  for (const [cell, spill] of metroSpill(w)) {
    if (cityIsDot(spill, Rpx) || !cityTileVisible(spill.of, Rpx) || cityIsDot(spill.of, Rpx)) {
      continue;
    }
    const x = grid.cx(cell), y = grid.cy(cell);
    if (vp && off(x, y)) {
      continue;
    }
    const provinceColor = w.provinceColor[w.raw.owner[cell]] || [200, 200, 200];
    drawCityTile(ctx, spill, x, y, R, { Rpx, s, lod, provinceColor, seed: cell });
  }
}

// The National Flag of Canada, drawn from its official construction: 1:2 (height:width), a red
// band one quarter of the width at each end, a white square in the middle, and the 11-point leaf
// (ui/emblem.js MAPLE_LEAF, on its 64 x 64 grid mapped onto the white square) in its centre.
// web/favicon.svg draws the same leaf path, in a square crop of the flag.
import { MAPLE_LEAF } from "./emblem.js";

/** Flag red: Pantone 032, RGB 213 43 30. */
export const FLAG_RED = "#D52B1E";

/** Draw the flag with its top-left corner at (x, y), h px tall and 2h wide. */
export function drawFlag(ctx, x, y, h) {
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, 2 * h, h);
  ctx.fillStyle = FLAG_RED;
  ctx.fillRect(x, y, h / 2, h);
  ctx.fillRect(x + 1.5 * h, y, h / 2, h);
  ctx.translate(x + h / 2, y);
  ctx.scale(h / 64, h / 64);
  ctx.fill(new Path2D(MAPLE_LEAF));
  ctx.restore();
}

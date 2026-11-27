// The maple-leaf emblem of the top bar, the favicon (web/favicon.svg holds the same path) and the
// share image: one path drawn for this project on a 64 x 64 grid, from the right half's points
// mirrored about x = 32.
const RIGHT = [
  [32, 4], [36.5, 12.5], [41, 10.5], [39.5, 23], [46, 17], [48, 21.5], [55.5, 19.5], [53, 27.5],
  [57, 30], [44.5, 40.5], [46.5, 45], [34, 43], [34.5, 58],
];
const POINTS = [...RIGHT, ...RIGHT.slice(1).reverse().map(([x, y]) => [64 - x, y])];

/** SVG path data of the leaf in a 64 x 64 box. */
export const MAPLE_LEAF = `M${POINTS.map(([x, y]) => `${x} ${y}`).join("L")}Z`;

/** Fill the leaf centred at (x, y), `size` px tall, on a canvas. */
export function drawMapleLeaf(ctx, x, y, size, color) {
  const k = size / 64;
  ctx.save();
  ctx.translate(x - 32 * k, y - 32 * k);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(MAPLE_LEAF));
  ctx.restore();
}

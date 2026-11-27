// The data credit line of the share image (app/shareImage.js).

/** Words of `text` wrapped into lines no wider than maxW at the context's font. */
function wrap(ctx, text, maxW) {
  const lines = [""];
  for (const w of text.split(" ")) {
    const last = lines[lines.length - 1];
    const next = last ? `${last} ${w}` : w;
    if (last && ctx.measureText(next).width > maxW) {
      lines.push(w);
    } else {
      lines[lines.length - 1] = next;
    }
  }
  return lines;
}

/**
 * "Data: …" (the publishers, main/shareCredit.js) across the share image's foot in at most two
 * lines: the font shrinks until every publisher fits, so none is ever cut.
 */
export function paintCredit(ctx, publishers, imgW, imgH, sans) {
  const text = `Data: ${publishers.join(", ")}`;
  let lines = [];
  for (const px of [13, 12, 11, 10, 9]) {
    ctx.font = `${px}px ${sans}`;
    lines = wrap(ctx, text, imgW - 88);
    if (lines.length <= 2) {
      break;
    }
  }
  console.assert(lines.length <= 2, "share credit does not fit");
  ctx.fillStyle = "#b9ab88";
  ctx.textAlign = "center";
  lines.forEach((t, i) => {
    ctx.fillText(t, imgW / 2, imgH - 12 - (lines.length - 1 - i) * 16);
  });
  ctx.textAlign = "left";
}

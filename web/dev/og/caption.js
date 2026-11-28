// The card's caption, bottom left on a navy scrim over the land south of the border: the flag and
// the CANADA wordmark of the app's top bar, one line that says what this is, and the data credit.
// Every size and gap is a multiple of 4 card px; the smallest text is 24 px.
import { CARD_H } from "./frame.js";
import { fitCredit } from "./credit.js";

export const TAGLINE = "Drawn as a strategy-game map from real public data";

const X = 40; // the caption's left edge, and the space under its last line
const FLAG_H = 64; // the flag is 128 x 64
const FLAG_Y = 448;
const MARK_PX = 48, MARK_TRACK = 8, MARK_X = X + 2 * FLAG_H + 24, MARK_Y = FLAG_Y + 48;
const LINE_PX = 28, LINE_Y = 548, LINE_CAP = 20; // size, baseline and capital height
const CREDIT_PX = 24, CREDIT_Y = 584;
const TEXT_MAX = 672; // text ends before southern Ontario
const NAVY = "11,21,32"; // the app's deep navy (#0b1520)
const GOLD = "#ecd08e", INK = "#efe4c6", INK_DIM = "#b9ab88"; // css/base.css

// The scrim: one navy, fading in from above the caption and out to the right of it.
const SCRIM = { top: 416, solid: 496, right: 608, end: 800, alpha: 0.86 };

function paintScrim(ctx) {
  const cv = ctx.canvas.ownerDocument.createElement("canvas");
  cv.width = SCRIM.end;
  cv.height = CARD_H - SCRIM.top;
  const g = cv.getContext("2d");
  const down = g.createLinearGradient(0, 0, 0, SCRIM.solid - SCRIM.top);
  down.addColorStop(0, `rgba(${NAVY},0)`);
  down.addColorStop(1, `rgba(${NAVY},${SCRIM.alpha})`);
  g.fillStyle = down;
  g.fillRect(0, 0, cv.width, cv.height);
  const across = g.createLinearGradient(SCRIM.right, 0, SCRIM.end, 0);
  across.addColorStop(0, "rgba(0,0,0,1)");
  across.addColorStop(1, "rgba(0,0,0,0)");
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = across;
  g.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(cv, 0, SCRIM.top);
}

/** One line of text from the caption's left edge; returns its right end. */
function line(ctx, text, font, color, x, y) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  return x + ctx.measureText(text).width;
}

/**
 * Paint the scrim and the caption. mods: {drawFlag, SERIF, SANS, spaced} from the app; pubs:
 * credit.js publishers(). Returns {rects: [flag and wordmark, the two lines] as {x, y, w, h},
 * tagline, credit, fits}.
 */
export function paintCaption(ctx, mods, pubs) {
  const { drawFlag, SERIF, SANS, spaced } = mods;
  paintScrim(ctx);
  ctx.save();
  ctx.fillStyle = "#120d06"; // the dark keyline that holds the flag's white square
  ctx.fillRect(X - 2, FLAG_Y - 2, 2 * FLAG_H + 4, FLAG_H + 4);
  drawFlag(ctx, X, FLAG_Y, FLAG_H);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  spaced(ctx, MARK_TRACK);
  const mark = line(ctx, "CANADA", `bold ${MARK_PX}px ${SERIF}`, GOLD, MARK_X, MARK_Y) - MARK_TRACK;
  spaced(ctx, 0);
  let right = line(ctx, TAGLINE, `${LINE_PX}px ${SERIF}`, INK, X, LINE_Y);
  ctx.font = `${CREDIT_PX}px ${SANS}`;
  const credit = fitCredit(ctx, pubs, TEXT_MAX);
  right = Math.max(right, line(ctx, credit, ctx.font, INK_DIM, X, CREDIT_Y));
  ctx.restore();
  const rects = [
    { x: X - 2, y: FLAG_Y - 2, w: mark - X + 2, h: FLAG_H + 4 },
    { x: X, y: LINE_Y - LINE_CAP, w: right - X, h: CREDIT_Y + 8 - LINE_Y + LINE_CAP },
  ];
  return { rects, tagline: TAGLINE, credit, fits: right - X <= TEXT_MAX };
}

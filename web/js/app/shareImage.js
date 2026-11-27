// The share image: the map with a caption strip (emblem and title, the lens and its ramp, the
// selection, the data credit and the site address) in a thin gold frame.
import { drawIcon, hasIcon } from "../icons.js";
import { drawMapleLeaf } from "../ui/emblem.js";
import { paintCredit } from "./shareCreditLine.js";
import { drawEstIcon, estLabel } from "../ui/estimate.js";

// The published site's address, ending in "/": printed on shared images and the trailer's end
// card, and what index.html's canonical, og:url, og:image and twitter:image must point at
// (tests/test_social_tags.py). While it is empty no address is printed, not even the page's host.
export const SITE_URL = "";
/** The address as printed: no scheme, no trailing slash ("" while there is none). */
export const SITE_LABEL = SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const IMG_W = 1600;
export const IMG_H = 900;
export const CAPTION_H = 150; // the strip: title, lens and selection, then the data credit
const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const SANS = '-apple-system, "Segoe UI", system-ui, sans-serif';

function spaced(ctx, px) {
  if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px";
}

function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

/** The map, rendered into its own canvas by info.renderMap and copied in on success. */
function paintMap(ctx, info, mapH) {
  ctx.fillStyle = "#0d2a47";
  ctx.fillRect(0, 0, IMG_W, mapH);
  const map = document.createElement("canvas");
  map.width = IMG_W;
  map.height = mapH;
  let ok = false;
  try {
    ok = info.renderMap(map, IMG_W, mapH);
  } catch (err) {
    console.warn("share: map render failed", err);
  }
  if (ok) ctx.drawImage(map, 0, 0);
}

/** The caption strip's background with its gold rule, from y0 down to imgH. */
function paintStrip(ctx, y0, imgH) {
  const g = ctx.createLinearGradient(0, y0, 0, imgH);
  g.addColorStop(0, "#24364a");
  g.addColorStop(1, "#111a25");
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, IMG_W, CAPTION_H);
  ctx.fillStyle = "#c9a45c";
  ctx.fillRect(0, y0, IMG_W, 3);
  ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.fillRect(0, y0 + 3, IMG_W, 1);
  ctx.fillStyle = "rgba(236,208,142,.25)";
  ctx.fillRect(0, y0 + 7, IMG_W, 1);
}

/** Emblem and title on the caption's centre line cy. */
function paintTitle(ctx, cy) {
  const ex = 64;
  for (const [r, fill] of [[30, "#120d06"], [28, "#c9a45c"], [24.5, "#a5262c"]]) {
    ctx.beginPath();
    ctx.arc(ex, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  drawMapleLeaf(ctx, ex, cy, 34, "#f8f0d8");
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ecd08e";
  ctx.font = `bold 36px ${SERIF}`;
  spaced(ctx, 5);
  ctx.fillText("CANADA", 112, cy + 2);
  spaced(ctx, 0);
  ctx.fillStyle = "#b9ab88";
  ctx.font = `italic 17px ${SERIF}`;
  ctx.fillText("A strategy-map atlas of the real economy", 114, cy + 28);
}

/** The lens's colours: a ramp with its end values, or one band per category. */
function paintRamp(ctx, info, lens, rx, ry) {
  const rw = 330, rh = 12, n = lens.ramp.length, cat = lens.format === "category";
  const rg = ctx.createLinearGradient(rx, 0, rx + rw, 0);
  lens.ramp.forEach((c, i) => {
    rg.addColorStop(cat ? i / n : i / (n - 1), c);
    if (cat) {
      rg.addColorStop((i + 1) / n, c);
    }
  });
  ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = rg;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.font = `14px ${SANS}`;
  ctx.fillStyle = "#d8cba8";
  if (cat) {
    ctx.fillText(`One colour per ${lens.unit}`, rx, ry + rh + 18);
    return;
  }
  ctx.fillText("≤ " + info.formatValue(lens, 0), rx, ry + rh + 18);
  ctx.textAlign = "right";
  ctx.fillText("≥ " + info.formatValue(lens, 1), rx + rw, ry + rh + 18);
  ctx.textAlign = "left";
}

/** An estimated lens: the estimate icon after its title (x, width tw) and its method above. */
function paintEstimate(ctx, lens, x, tw, cy) {
  if (!drawEstIcon(ctx, lens?.estimate, x + tw + 14, cy - 16, 18)) return;
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = "#b9a6e8";
  ctx.fillText(fit(ctx, `Estimate: ${estLabel(lens.estimate)}`, 420), x, cy - 36);
}

/** The lens name with its icon, and its ramp with the end values (or the terrain blurb). */
function paintLens(ctx, info, cy) {
  const mx = 640;
  const lens = info.lens;
  const iconOk = (id) => id && hasIcon(id);
  const lensIcon = lens ? (iconOk(lens.icon) ? lens.icon : null) : "terrain";
  if (lensIcon) drawIcon(ctx, lensIcon, mx + 20, cy - 16, 40, { shadow: true });
  ctx.fillStyle = "#ecd08e";
  ctx.font = `24px ${SERIF}`;
  spaced(ctx, 1.5);
  const title = (lens ? lens.name : "Terrain").toUpperCase() + (lens ? " LENS" : "");
  ctx.fillText(title, mx + 50, cy - 8);
  const tw = ctx.measureText(title).width;
  spaced(ctx, 0);
  paintEstimate(ctx, lens, mx + 50, tw, cy);
  if (lens?.ramp?.length) {
    paintRamp(ctx, info, lens, mx + 50, cy + 4);
  } else {
    ctx.font = `15px ${SANS}`;
    ctx.fillStyle = "#b9ab88";
    ctx.fillText("Land cover, relief, rivers and resources", mx + 50, cy + 16);
  }
}

/** Right-aligned: the selection and the site address. */
function paintCredits(ctx, info, cy) {
  const rx = IMG_W - 44;
  ctx.textAlign = "right";
  const sel = info.selection;
  if (sel?.name) {
    ctx.font = `13px ${SANS}`;
    ctx.fillStyle = "#b9ab88";
    spaced(ctx, 2);
    const kind = sel.kind === "city" ? "CITY" : sel.territory ? "TERRITORY" : "PROVINCE";
    ctx.fillText(kind, rx, cy - 30);
    spaced(ctx, 0);
    ctx.font = `bold 24px ${SERIF}`;
    ctx.fillStyle = "#f3e6c4";
    ctx.fillText(fit(ctx, sel.name, 460), rx, cy - 6);
  }
  if (SITE_LABEL) {
    ctx.font = `bold 17px ${SERIF}`;
    ctx.fillStyle = "#c9a45c";
    spaced(ctx, 1);
    ctx.fillText(SITE_LABEL, rx, cy + 24);
    spaced(ctx, 0);
  }
  ctx.textAlign = "left";
}

/**
 * Compose the share image.
 * info: {renderMap(canvas, w, h) → bool, lens (lens object or null), formatValue(lens, t) →
 *        string, selection: {kind, name, sub} | null, credit() → [publisher] (after renderMap)}
 */
export function composeImage(info, { height = IMG_H } = {}) {
  // a shorter frame serves 1.91:1 social cards
  const imgH = Math.max(CAPTION_H + 100, Math.round(height));
  const cv = document.createElement("canvas");
  cv.width = IMG_W;
  cv.height = imgH;
  const ctx = cv.getContext("2d");
  const mapH = imgH - CAPTION_H;
  paintMap(ctx, info, mapH);
  paintStrip(ctx, mapH, imgH);
  const cy = mapH + 62;
  paintTitle(ctx, cy);
  paintLens(ctx, info, cy);
  paintCredits(ctx, info, cy);
  paintCredit(ctx, info.credit?.() || [], IMG_W, imgH, SANS);
  // Thin gold frame around the whole picture
  ctx.strokeStyle = "rgba(201,164,92,.85)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, IMG_W - 2, imgH - 2);
  return cv;
}

// The share image's caption text: its two fonts, letter spacing, and fitting a line to a width.

export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = '-apple-system, "Segoe UI", system-ui, sans-serif';

export function spaced(ctx, px) {
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = px + "px";
  }
}

export function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) {
    return text;
  }
  let t = text;
  while (t.length > 3 && ctx.measureText(t + "…").width > maxW) {
    t = t.slice(0, -1);
  }
  return t + "…";
}

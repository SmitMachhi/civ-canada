// The City View dock's width (css px) for the window's width: wide screens get a fixed width,
// narrower ones 42% of the window, never under 340 px.
export function dockWidth() {
  const w = innerWidth;
  if (w >= 1500) {
    return 470;
  }
  if (w >= 1100) {
    return 430;
  }
  return Math.max(340, Math.round(w * 0.42));
}

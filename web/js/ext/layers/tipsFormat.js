// Number formats shared by the map-art tooltips (tips.js): a signed change and dollars.
import { int } from "../../format.js";

export function sign(x) {
  if (x > 0) {
    return "+";
  }
  if (x < 0) {
    return "−";
  }
  return "±";
}

export function cad(n) {
  if (n == null || !Number.isFinite(n)) {
    return "–";
  }
  const a = Math.abs(n);
  if (a >= 1e9) {
    return `$${(n / 1e9).toFixed(a >= 1e10 ? 1 : 2)} billion`;
  }
  if (a >= 1e6) {
    return `$${(n / 1e6).toFixed(1)} million`;
  }
  return `$${int(n)}`;
}

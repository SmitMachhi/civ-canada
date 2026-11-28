export function compact(n) {
  if (n == null || Number.isNaN(n)) {
    return "–";
  }
  const a = Math.abs(n);
  if (a >= 1e12) {
    return (n / 1e12).toFixed(a >= 1e13 ? 1 : 2) + "T";
  }
  if (a >= 1e9) {
    return (n / 1e9).toFixed(a >= 1e11 ? 0 : 1) + "B";
  }
  if (a >= 1e6) {
    return (n / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M";
  }
  if (a >= 1e3) {
    return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K";
  }
  return String(Math.round(n));
}

export const money = (n) => (n == null ? "–" : "$" + compact(n));
export const dollars = (n) => (n == null ? "–" : "$" + Math.round(n).toLocaleString("en-CA"));
export const int = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-CA"));

/**
 * A share (0..1) as a percentage with d decimals. A share that is not exactly 1 never prints
 * "100%" and one that is not exactly 0 never prints "0%": it gets at least one decimal, and
 * where that still rounds to the end it reads ">99.9%" or "<0.1%". Values outside 0..1
 * (changes, ratios) print as they are.
 */
export function pct(x, d = 1) {
  if (x == null) {
    return "–";
  }
  const p = x * 100;
  if (!(x > 0 && x < 1)) {
    return p.toFixed(d) + "%";
  }
  const k = Math.max(d, 1), step = 10 ** -k;
  if (+p.toFixed(k) >= 100) {
    return `>${(100 - step).toFixed(k)}%`;
  }
  if (+p.toFixed(k) <= 0) {
    return `<${step.toFixed(k)}%`;
  }
  const atEnd = +p.toFixed(d) >= 100 || +p.toFixed(d) <= 0;
  return p.toFixed(atEnd ? k : d) + "%";
}

export function yieldValue(y, v) {
  return y.unit === "cad" ? money(v) : compact(v);
}

export function popShort(n) {
  if (n == null || Number.isNaN(n)) {
    return "–";
  }
  if (n >= 1e7) {
    return Math.round(n / 1e6) + "M";
  }
  if (n >= 1e6) {
    return (n / 1e6).toFixed(1) + "M";
  }
  return Math.round(n / 1e3) + "K";
}

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

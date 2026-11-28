// Number formatting for the advisor kit, built on web/js/format.js. Money is Canadian dollars.
// Formats follow lenses.json and divisions.json: int | cad | pct (0..1 fraction) | float |
// minutes | years | km2 | text, plus our own: money (compact $), signed (signed %), lq (×1.23),
// mw, count, ratio (×4.2).
import { compact, dollars, int, money, pct } from "../../../format.js";
import { fin } from "./util.js";

export { compact, dollars, int, money, pct };

export function signedPct(g, d = 1) {
  if (!fin(g)) {
    return "–";
  }
  return `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(d)}%`;
}

/** The decimals that keep a scaled magnitude (already divided by its unit) at 3 figures. */
function decimals3(scaled) {
  if (scaled >= 100) {
    return 0;
  }
  if (scaled >= 10) {
    return 1;
  }
  return 2;
}

/** "+" for a positive value, "−" for a negative one, nothing for zero. */
function signOf(v) {
  if (v > 0) {
    return "+";
  }
  if (v < 0) {
    return "−";
  }
  return "";
}

// Counts to three significant figures (1.12M vs 1.11M rather than 1.1M twice).
export function count3(n) {
  if (!fin(n)) {
    return "–";
  }
  const a = Math.abs(n);
  const sig = (d, unit) => (n / d).toFixed(decimals3(a / d)) + unit;
  if (a >= 1e12) {
    return sig(1e12, "T");
  }
  if (a >= 1e9) {
    return sig(1e9, "B");
  }
  if (a >= 1e6) {
    return sig(1e6, "M");
  }
  if (a >= 1e4) {
    return sig(1e3, "K");
  }
  return int(n);
}

export function mw(v) {
  if (!fin(v)) {
    return "–";
  }
  if (Math.abs(v) >= 10000) {
    return `${(v / 1000).toFixed(v >= 1e5 ? 0 : 1)} GW`;
  }
  return `${int(v)} MW`;
}

const FULL = {
  int: (v) => (Math.abs(v) >= 1e6 ? count3(v) : int(v)),
  cad: (v) => (Math.abs(v) >= 1e6 ? money(v) : dollars(v)),
  money,
  pct: (v) => pct(v),
  signed: (v) => signedPct(v),
  lq: (v) => `×${v.toFixed(2)}`,
  ratio: (v) => `×${v.toFixed(1)}`,
  minutes: (v) => `${v.toFixed(1)} min`,
  years: (v) => `${v.toFixed(1)} yrs`,
  km2: (v) => `${int(v)} km²`,
  mw,
  float: (v) => {
    const a = Math.abs(v);
    if (a >= 100) {
      return int(v);
    }
    if (a >= 10) {
      return v.toFixed(1);
    }
    return v.toFixed(2);
  },
};
FULL.count = FULL.int;

/** Full-ish text for a value in a given format (tables, tooltips). */
export function fmtValue(format, v) {
  if (format === "text") {
    return v == null || v === "" ? "–" : String(v);
  }
  if (!fin(v)) {
    return "–";
  }
  if (FULL[format]) {
    return FULL[format](v);
  }
  const a = Math.abs(v);
  if (a >= 1e4) {
    return count3(v);
  }
  if (a >= 100) {
    return int(v);
  }
  return v.toFixed(2);
}

/** Compact text for a table cell: $121K, 9.4M, +2.1%, 12.3%, 4,210 km². */
export function fmtCell(format, v) {
  if (format === "text") {
    return fmtValue(format, v);
  }
  if (!fin(v)) {
    return "–";
  }
  const a = Math.abs(v);
  if (format === "int" || format === "count") {
    return a >= 1e4 ? count3(v) : int(v);
  }
  if (format === "cad") {
    return a >= 1e4 ? `$${count3(v)}` : dollars(v);
  }
  if (format === "km2") {
    return a >= 1e5 ? `${count3(v)} km²` : `${int(v)} km²`;
  }
  if (format === "float" && a >= 1e4) {
    return count3(v);
  }
  return fmtValue(format, v);
}

/** Short text for axis ticks and chips. */
export function fmtShort(format, v) {
  if (!fin(v)) {
    return "–";
  }
  if (format === "cad" || format === "money") {
    return money(v);
  }
  if (format === "pct") {
    return pct(v, Math.abs(v) < 0.1 && v !== 0 ? 1 : 0).replace(/\.0%$/, "%");
  }
  if (format === "signed") {
    return `${signOf(v)}${+Math.abs(v * 100).toFixed(1)}%`;
  }
  if (format === "lq" || format === "ratio") {
    return `×${+v.toFixed(1)}`;
  }
  if (format === "mw") {
    return mw(v);
  }
  if (format === "minutes" || format === "years") {
    return String(+v.toFixed(0));
  }
  return Math.abs(v) >= 1000 ? compact(v) : String(+v.toPrecision(3));
}

/** Parse "1.5M", "250k", "12%", "$80K", "-3%" into a number in the field's units. */
export function parseNum(text, format) {
  if (text == null) {
    return null;
  }
  let s = String(text).trim().replace(/[,$\s]/g, "").replace(/^−/, "-");
  if (!s) {
    return null;
  }
  let isPct = false;
  if (s.endsWith("%")) {
    isPct = true;
    s = s.slice(0, -1);
  }
  const m = /^(-?\d*\.?\d+)([kmbt]?)$/i.exec(s);
  if (!m) {
    return null;
  }
  let v = parseFloat(m[1]) * { "": 1, k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[2].toLowerCase()];
  if ((format === "pct" || format === "signed") && (isPct || Math.abs(v) > 1)) {
    v /= 100;
  }
  return v;
}

// Lens values as text: a hex's value, a legend tick, and the value at a point of the ramp.
import { compact, pct } from "../../format.js";

// Whole numbers read as integers, but a real fractional value under 10 keeps 1–2 significant
// digits so a sparse cell (0.34 people/km²) never shows as "0".
function intish(v) {
  if (Number.isInteger(v) || Math.abs(v) >= 10) {
    return compact(v);
  }
  return Math.abs(v) < 1 ? String(+v.toPrecision(1)) : v.toFixed(1);
}

// A people-per-km² density unit reads as " /km²"; any other unit follows its value after a space.
function intUnit(unit) {
  if (unit?.startsWith("people")) {
    return " /km²";
  }
  return unit ? " " + unit : "";
}

export function formatLensValue(lens, v) {
  if (v == null || !Number.isFinite(v)) {
    return "not available";
  }
  switch (lens.format) {
    case "category": return lens.categories?.[Math.round(v)]?.name ?? "not available";
    case "cad": return "$" + compact(v);
    case "pct": return pct(v, v < 0.1 ? 1 : 0);
    case "int":
      return intish(v) + intUnit(lens.unit);
    case "minutes": return v.toFixed(0) + " min";
    case "years": return v.toFixed(1) + " yrs";
    case "float": return (v < 10 ? v.toFixed(1) : compact(v)) + (lens.unit ? " " + lens.unit : "");
  }
  if (lens.unit?.includes("$")) {
    return "$" + compact(v);
  }
  return (v < 10 ? v.toFixed(1) : compact(v)) + (lens.unit?.startsWith("people") ? " /km²" : "");
}

// A legend tick: the number alone (a long unit such as "adherents per 100 residents" is printed
// once on the legend's unit line instead, so five ticks never overprint), "0" rather than "≤ 0.0"
// when the scale starts at zero, and ≤ / ≥ on the ends because the ramp clamps values beyond its
// domain.
export function formatLensTick(lens, t, k = -1) {
  const raw = lensValueAt(lens, t);
  // a count never reads "4.5", but a tick under 1 on a log scale (density) keeps its digits, so
  // the low ticks never all read "0"
  const fraction = lens.scale === "log" && Math.abs(raw) < 1;
  const v = lens.format === "int" && Number.isFinite(raw) && !fraction ? Math.round(raw) : raw;
  const short = (lens.format === "int" || lens.format === "float") && lens.unit
    && lens.unit.length > 4 && !(lens.format === "int" && lens.unit.startsWith("people"))
    ? { ...lens, unit: null } : lens;
  let s = formatLensValue(short, v);
  const zero = Number.isFinite(v) && Math.abs(v) < 1e-9;
  if (zero) {
    s = s.replace(/^(\$?)0\.0+(?!\d)/, (_, d) => d + "0");
  }
  if (k === 0 && !zero) {
    s = "≤ " + s;
  } else if (k === 4) {
    s = "≥ " + s;
  }
  return s;
}

// Value at position t (0..1) along the lens ramp: the inverse of world.js lensScale().
export function lensValueAt(lens, t) {
  const [d0, d1] = lens.domain;
  if (lens.scale === "log") {
    return Math.exp(Math.log(d0) + t * (Math.log(d1) - Math.log(d0)));
  }
  return d0 + t * (d1 - d0);
}

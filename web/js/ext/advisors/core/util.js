// Numbers and scales for the advisor kit.
export { esc } from "../../../format.js";

export const fin = Number.isFinite;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ratio = (a, b) => (fin(a) && fin(b) && b !== 0 ? a / b : null);

export function sum(list, f = (x) => x) {
  let a = 0;
  for (const x of list) {
    const v = f(x);
    if (fin(v)) {
      a += v;
    }
  }
  return a;
}

export function quantile(sorted, q) {
  if (!sorted.length) {
    return null;
  }
  const k = (sorted.length - 1) * q;
  const lo = Math.floor(k), hi = Math.ceil(k);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (k - lo);
}

/** Extent [min, max] of the finite values (positive only when `positive`), or null. */
export function extent(vals, positive = false) {
  let a = Infinity, b = -Infinity;
  for (const v of vals) {
    if (!fin(v) || (positive && v <= 0)) {
      continue;
    }
    if (v < a) {
      a = v;
    }
    if (v > b) {
      b = v;
    }
  }
  return a <= b ? [a, b] : null;
}

/** Robust domain: the [q, 1-q] quantiles of the finite values. */
export function robustDomain(vals, q = 0.02, positive = false) {
  const s = vals.filter((v) => fin(v) && (!positive || v > 0)).sort((a, b) => a - b);
  if (!s.length) {
    return null;
  }
  let lo = quantile(s, q), hi = quantile(s, 1 - q);
  if (!(hi > lo)) {
    lo = s[0];
    hi = s[s.length - 1];
  }
  if (!(hi > lo)) {
    hi = lo + 1;
  }
  return [lo, hi];
}

/** The value transform of an axis: log10 (null for non-positive values) or none. */
function axisTransform(log) {
  if (log) {
    return (v) => (v > 0 ? Math.log10(v) : null);
  }
  return (v) => v;
}

/** The "nice" multiplier (1, 2, 5 or 10) for a step whose mantissa is err (1 to 10). */
function niceMultiplier(err) {
  if (err >= 7.5) {
    return 10;
  }
  if (err >= 3.5) {
    return 5;
  }
  if (err >= 1.5) {
    return 2;
  }
  return 1;
}

/** The log-tick multipliers: 1, 2, 5 on a short range, 1, 3 on a medium one, else 1. */
function logMultipliers(decades) {
  if (decades <= 2) {
    return [1, 2, 5];
  }
  if (decades <= 4) {
    return [1, 3];
  }
  return [1];
}

/** Maps a domain value to [r0, r1]; `log` uses log10 (non-positive values map to null). */
export function scale(domain, range, { log = false, clampOut = false } = {}) {
  const [r0, r1] = range;
  const t = axisTransform(log);
  const a = t(domain[0]), b = t(domain[1]);
  const f = (v) => {
    const tv = fin(v) ? t(v) : null;
    if (tv == null) {
      return null;
    }
    let k = b === a ? 0.5 : (tv - a) / (b - a);
    if (clampOut) {
      k = clamp(k, 0, 1);
    }
    return r0 + k * (r1 - r0);
  };
  f.invert = (p) => {
    const tv = a + ((p - r0) / (r1 - r0 || 1)) * (b - a);
    return log ? 10 ** tv : tv;
  };
  f.domain = domain;
  f.range = range;
  f.log = log;
  return f;
}

/** Nice linear ticks (about `n`). */
export function ticks(d0, d1, n = 5) {
  if (!(d1 > d0)) {
    return [d0];
  }
  const step0 = (d1 - d0) / Math.max(1, n);
  const mag = 10 ** Math.floor(Math.log10(step0));
  const err = step0 / mag;
  const step = mag * niceMultiplier(err);
  const out = [];
  for (let v = Math.ceil(d0 / step) * step; v <= d1 + step * 1e-9; v += step) {
    out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
  }
  return out;
}

/** Log ticks: powers of ten, plus 2 and 5 multiples when the range is short. */
export function logTicks(d0, d1) {
  if (!(d0 > 0) || !(d1 > d0)) {
    return [d0];
  }
  const e0 = Math.floor(Math.log10(d0)), e1 = Math.ceil(Math.log10(d1));
  const mult = logMultipliers(e1 - e0);
  const out = [];
  for (let e = e0; e <= e1; e++) {
    for (const m of mult) {
      const v = m * 10 ** e;
      if (v >= d0 * 0.999 && v <= d1 * 1.001) {
        out.push(v);
      }
    }
  }
  return out.length >= 2 ? out : [d0, d1];
}

/** Expand a domain by a fraction of its span (or by a factor on a log axis). */
export function pad(domain, k = 0.04, log = false) {
  const [a, b] = domain;
  if (log) {
    const f = (b / a) ** k;
    return [a / f, b * f];
  }
  const p = (b - a) * k || Math.abs(a) * 0.1 || 1;
  return [a - p, b + p];
}

/** Top-N: rows sorted by f desc (or asc), skipping non-finite, with a population floor. */
export function topBy(rows, f, opts = {}) {
  const { n = 10, asc = false, min = 0, pop = (r) => r.v.population } = opts;
  return rows
    .filter((r) => !min || (pop(r) ?? 0) >= min)
    .map((r) => ({ r, v: f(r) }))
    .filter((x) => fin(x.v))
    .sort((a, b) => (asc ? a.v - b.v : b.v - a.v))
    .slice(0, n);
}

export function medianOf(rows, key) {
  const s = rows.map((r) => r.v[key]).filter(fin).sort((a, b) => a - b);
  return s.length ? quantile(s, 0.5) : null;
}

/** The labour force with an industry (2021 Census): the sum of a place's `jobs` sectors. */
export function labourForce(o) {
  const v = Object.values(o?.jobs || {}).filter(fin);
  return v.length ? v.reduce((a, x) => a + x, 0) : null;
}

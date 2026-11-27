// Leaderboard helpers for the reports: the areas they rank (provinces and metros), the top rows,
// every area sorted, and which provinces the ranking covers.
import { compact, int } from "../../format.js";
import { count3, fin } from "./stats.js";

const TOP = 8;

// Areas the leaderboards rank: provinces (index into provinces.json = world.json) and metro areas.
export function areas(provinces, cities) {
  const st = (Array.isArray(provinces) ? provinces : [])
    .map((o, i) => (o
      ? { kind: "province", ref: i, name: o.name || o.abbr || "?", sub: o.abbr || "", o } : null))
    .filter(Boolean);
  const metros = (Array.isArray(cities) ? cities : [])
    .filter((c) => c && c.metro !== false)
    .map((c) => ({
      kind: "city", ref: c.id, name: c.name, sub: (c.provinces || []).join("–"), o: c,
    }));
  return { st, metros };
}

// Top TOP rows by valueOf(o); null values are skipped. opts: {asc, min (population), fmt, exact
// (full-precision text for the row's tooltip), subOf}
export function rank(list, valueOf, opts = {}) {
  const { asc = false, min = 0, fmt = count3, exact = int, subOf = null } = opts;
  return list
    .filter((r) => !min || (r.o.population ?? 0) >= min)
    .map((r) => ({ r, v: valueOf(r.o) }))
    .filter((x) => fin(x.v))
    .sort((a, b) => (asc ? a.v - b.v : b.v - a.v))
    .slice(0, TOP)
    .map(({ r, v }, i) => ({
      rank: i + 1, kind: r.kind, ref: r.ref, name: r.name, sub: subOf ? subOf(r.o) : r.sub,
      value: v, text: fmt(v), exact: exact ? exact(v) : "",
    }));
}

// Which rows the "States" rankings cover (provinces.json, all on the map); when the national total
// includes people outside them (Alaska and Hawaii are not on the map), say so rather than imply
// all 50 are ranked.
export function stateScope(n, st) {
  const abbrs = new Set(st.map((r) => r.o.abbr).filter(Boolean));
  const hasDC = abbrs.has("DC");
  const sum = st.reduce((a, r) => a + (fin(r.o.population) ? r.o.population : 0), 0);
  const gap = fin(n.population) && n.population > 0 ? (n.population - sum) / n.population : 0;
  const label = hasDC ? "States & DC" : "States";
  if (!st.length || gap < 0.001) return { label, note: "" };
  const missing = [["AK", "Alaska"], ["HI", "Hawaii"]].filter(([a]) => !abbrs.has(a))
    .map(([, name]) => name);
  const outside = missing.length ? missing.join(" and ")
    : `${compact(n.population - sum)} residents`;
  const what = `${st.length - (hasDC ? 1 : 0)} states on the map${hasDC ? " + DC" : ""}`;
  const verb = missing.length > 1 ? "are" : "is";
  return {
    label, inMap: `${hasDC ? "Map states & DC" : "Map states"}`,
    note: `Ranks the ${what}; ${outside} ${verb} in the U.S. total but not ranked.`,
  };
}

// Sorted [{r, v}] of every area with a value (for extremes and medians).
export function sorted(list, valueOf, min = 0) {
  return list
    .filter((r) => !min || (r.o.population ?? 0) >= min)
    .map((r) => ({ r, v: valueOf(r.o) }))
    .filter((x) => fin(x.v))
    .sort((a, b) => b.v - a.v);
}

// Leaderboard helpers for the reports: the areas they rank (provinces and metros), the top rows,
// every area sorted, and which provinces the ranking covers.
import { compact, int } from "../../format.js";
import { count3, fin } from "./stats.js";

const TOP = 8;

// Areas the leaderboards rank: provinces (index into provinces.json = world.json) and CMAs.
export function areas(provinces, cities) {
  const st = (Array.isArray(provinces) ? provinces : [])
    .map((o, i) => (o
      ? { kind: "province", ref: i, name: o.name || o.abbr || "?", sub: o.abbr || "", o } : null))
    .filter(Boolean);
  // a CMA's provinces (pruids) shown by their abbreviations
  const abbr = new Map(st.map((r) => [r.o.pruid, r.sub]));
  const metros = (Array.isArray(cities) ? cities : [])
    .filter((c) => c && c.metro !== false)
    .map((c) => ({
      kind: "city", ref: c.id, name: c.name, o: c,
      sub: (c.provinces || []).map((p) => abbr.get(p) || p).join("–"),
    }));
  return { st, metros };
}

// Top TOP rows by valueOf(o); null values are skipped. A row's rank is shared on a tie, as the
// data's ranks are (nation.json rules.ranks, pipeline/build/ranking.py): 1 + the number of
// rows with a better value, so census counts rounded to 5 can read 1, 2, 2, 4. opts: {asc, min
// (population), fmt, exact (full-precision text for the row's tooltip), subOf}
export function rank(list, valueOf, opts = {}) {
  const { asc = false, min = 0, fmt = count3, exact = int, subOf = null } = opts;
  const rows = list
    .filter((r) => !min || (r.o.population ?? 0) >= min)
    .map((r) => ({ r, v: valueOf(r.o) }))
    .filter((x) => fin(x.v))
    .sort((a, b) => (asc ? a.v - b.v : b.v - a.v));
  return rows.slice(0, TOP).map(({ r, v }) => ({
    rank: 1 + rows.findIndex((x) => x.v === v), kind: r.kind, ref: r.ref, name: r.name,
    sub: subOf ? subOf(r.o) : r.sub, value: v, text: fmt(v), exact: exact ? exact(v) : "",
  }));
}

// Which rows the "Provinces" rankings cover (provinces.json: all 13 are on the map); when the
// national total includes people outside them, say so rather than imply everyone is ranked.
export function provinceScope(n, st) {
  const sum = st.reduce((a, r) => a + (fin(r.o.population) ? r.o.population : 0), 0);
  const gap = fin(n.population) && n.population > 0 ? (n.population - sum) / n.population : 0;
  const label = "Provinces and territories";
  if (!st.length || gap < 0.001) {
    return { label, note: "" };
  }
  return {
    label, inMap: label,
    note: `Ranks the ${st.length} provinces and territories; `
      + `${compact(n.population - sum)} residents are in the Canada total but not ranked.`,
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

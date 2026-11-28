// Search matching: the cities, provinces and territories as entries, and how a query ranks them.

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
const MAX = 8;

export function searchEntries(opts) {
  const entries = [];
  for (const c of opts.cities || []) {
    entries.push({ kind: "city", city: c, name: c.name, n: norm(c.name), full: norm(c.full),
      pop: c.population || 0, sub: c.full || "", label: c.name });
  }
  (opts.provinces || []).forEach((s, index) => {
    if (!s) {
      return;
    }
    // "BC", "b.c.", "PEI", "QC": the abbreviation without dots or spaces, or the postal code.
    const codes = [s.abbr, s.postal].map((a) => norm(a).replace(/ /g, "")).filter(Boolean);
    entries.push({ kind: "province", index, name: s.name, n: norm(s.name), full: norm(s.abbr),
      codes, pop: s.population || 0, sub: s.territory ? "Territory" : "Province", label: s.name });
  });
  return entries;
}

function score(e, q) {
  if (e.codes?.includes(q.replace(/ /g, ""))) {
    return 0;
  }
  if (e.n.startsWith(q)) {
    return e.n === q ? 0 : 1;
  }
  if ((" " + e.n).includes(" " + q)) {
    return 2;
  }
  if ((" " + e.full).includes(" " + q)) {
    return 3;
  }
  if (e.n.includes(q)) {
    return 4;
  }
  if (e.full.includes(q)) {
    return 5;
  }
  return -1;
}

export function rank(entries, q) {
  q = norm(q);
  if (!q) {
    return [];
  }
  const out = [];
  for (const e of entries) {
    const s = score(e, q);
    if (s >= 0) {
      out.push([s, e]);
    }
  }
  out.sort((a, b) => a[0] - b[0] || b[1].pop - a[1].pop);
  return out.slice(0, MAX).map((x) => x[1]);
}

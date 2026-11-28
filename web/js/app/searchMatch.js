// Search matching: the cities, provinces, territories and landmarks as entries, and how a
// query ranks them.
import { hasLandmarkArt } from "../render/art/sites.js";
import { signatureId } from "../render/art/city/signature.js";

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
const MAX = 8;

// Landmark sites (drawn art) and signatures (drawn city art) as searchable entries.
function landmarkEntries(opts) {
  const out = [];
  const sites = opts.landmarks?.sites || [];
  for (const s of sites) {
    if (!hasLandmarkArt(s.art)) {
      continue;
    }
    const prov = (opts.provinces || []).find((p) => p.pruid === s.province);
    out.push({ name: s.name, sub: "Landmark · " + (prov?.name || ""), site: s });
  }
  for (const sig of opts.landmarks?.signatures || []) {
    const city = (opts.cities || []).find((c) => c.id === sig.city);
    if (city && signatureId(city)) {
      out.push({ name: sig.name, sub: "Landmark · " + city.name, city });
    }
  }
  return out;
}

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
  for (const e of landmarkEntries(opts)) {
    entries.push({ kind: "landmark", ...e, n: norm(e.name), full: "", pop: 0,
      label: e.name });
  }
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

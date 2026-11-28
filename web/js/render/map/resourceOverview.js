// The zoomed-out resource overview: each province's few headline sites.
const RESOURCE_OVERVIEW_PER_PROVINCE = 2;

// Per province: the biggest site of each type (relative to the largest of that type nationally).
function overviewCandidates(w, filter) {
  const res = w.resources;
  const owner = w.raw.owner;
  const cand = new Map(); // province -> Map<type, item>
  for (const [i, list] of res.byCell) {
    const st = owner[i];
    if (st == null || st < 0) {
      continue;
    }
    if (!cand.has(st)) {
      cand.set(st, new Map());
    }
    const m = cand.get(st);
    for (const it of list) {
      if (filter && !filter(it)) {
        continue;
      }
      const cur = m.get(it.type);
      if (!cur || (res.norm.get(it) ?? 0) > (res.norm.get(cur) ?? 0)) {
        m.set(it.type, it);
      }
    }
  }
  return cand;
}

// Zoomed out: each province's few headline sites, so the resource layer still says something at the
// national view. Per province, up to RESOURCE_OVERVIEW_PER_PROVINCE of distinct types, with types
// already picked often elsewhere discounted so the overview isn't a wall of coal plants. Cached on
// the prepared resources as Map<cell, item>.
export function overviewItems(w, filter = null, sig = "") {
  const res = w.resources;
  if (res.overview && res.overviewSig === sig) {
    return res.overview;
  }
  const cand = overviewCandidates(w, filter);
  const used = new Map();
  const out = new Map();
  const provinces = [...cand.keys()].sort((a, b) => a - b);
  for (let round = 0; round < RESOURCE_OVERVIEW_PER_PROVINCE; round++) {
    for (const st of provinces) {
      const m = cand.get(st);
      let best = null, bestScore = 0.02;
      for (const it of m.values()) {
        if (out.has(it.cell)) {
          continue;
        }
        const score = (res.norm.get(it) ?? 0) * 0.8 ** (used.get(it.type) ?? 0);
        if (score > bestScore) {
          best = it;
          bestScore = score;
        }
      }
      if (!best) {
        continue;
      }
      out.set(best.cell, best);
      m.delete(best.type);
      used.set(best.type, (used.get(best.type) ?? 0) + 1);
    }
  }
  res.overview = out;
  res.overviewSig = sig;
  return out;
}

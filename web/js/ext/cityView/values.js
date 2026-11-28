// Value helpers for the City View: the population series, rank counts and resource values shown in
// the header, stats and map marks. Pure functions over city / resources data.
/** Population series [{year, value, status}] from pop_series (null years dropped); status is the
 * publisher's mark of the year (pop_status, e.g. "preliminary") or "". */
export function popSeries(city) {
  const s = city.pop_series;
  if (!s || typeof s !== "object") {
    return [];
  }
  return Object.entries(s)
    .filter(([, v]) => Number.isFinite(v))
    .map(([y, v]) => ({ year: +y, value: v, status: city.pop_status?.[y] || "" }))
    .sort((a, b) => a.year - b.year);
}

/** How many cities have a non-null rank for this key (the "of N"). */
export function rankCount(cities, key) {
  let n = 0;
  for (const c of cities) {
    if (c.ranks?.[key] != null) {
      n++;
    }
  }
  return n;
}

/** A resource value with its unit, short ("3.9 GW", "878 jobs"). */
export function resourceValue(item, type, compact) {
  const v = item.value;
  if (!Number.isFinite(v)) {
    return "";
  }
  const u = type?.unit || "";
  if (u === "MW") {
    if (v < 1000) {
      return `${Math.round(v)} MW`;
    }
    const digits = v >= 10000 ? 0 : 1;
    return `${(v / 1000).toFixed(digits)} GW`;
  }
  return `${compact(v)} ${u}`.trim();
}
